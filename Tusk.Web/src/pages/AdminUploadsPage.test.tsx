import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import type { UploadUsageDto } from '../api/types'
import { formatDateTime } from '../format'
import { renderWithQueryClient } from '../test/render'
import { API, server } from '../test/server'
import AdminUploadsPage from './AdminUploadsPage'

const MB = 1024 * 1024
const doubledUntil = '2026-12-31T16:00:00Z'

const person = (userId: string, fullName: string, usedMb: number, limitMb = 200): UploadUsageDto => ({
  userId,
  fullName,
  email: `${userId}@x.test`,
  usedBytes: usedMb * MB,
  limitBytes: limitMb * MB,
  doubledUntil: limitMb === 200 ? null : doubledUntil,
})

function mockUsage(...people: UploadUsageDto[]) {
  const store = { people, doubled: [] as unknown[] }
  server.use(
    http.get(`${API}/api/admin/upload-usage`, () => HttpResponse.json(store.people)),
    http.put(`${API}/api/admin/users/:id/double-upload-limit`, ({ params }) => {
      store.doubled.push(params.id)
      store.people = store.people.map((p) => (p.userId === params.id ? { ...p, limitBytes: 400 * MB, doubledUntil } : p))
      const updated = store.people.find(({ userId }) => userId === params.id)
      return updated
        ? HttpResponse.json(updated)
        : new HttpResponse('This user no longer exists.', { status: 404, headers: { 'Content-Type': 'text/plain' } })
    }),
  )
  return store
}

const rowOf = async (name: string) => (await screen.findByTitle(name)).closest('tr')!

const doubleButton = (name: string) => screen.findByRole('button', { name: `Double the limit of ${name}` })

describe('AdminUploadsPage', () => {
  it('shows how much each person has used', async () => {
    mockUsage(person('c1', 'Cara Full', 199.5), person('c2', 'Dan Doubled', 300, 400))
    renderWithQueryClient(<AdminUploadsPage />)

    const cara = within(await rowOf('Cara Full'))
    expect(cara.getByText('199.5 MB of 200 MB')).toBeInTheDocument()
    expect(cara.getByRole('button')).toBeEnabled()

    const dan = within(await rowOf('Dan Doubled'))
    expect(dan.getByText('300 MB of 400 MB')).toBeInTheDocument()
    expect(dan.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '75')
    expect(dan.getByText(`Doubled until ${formatDateTime(doubledUntil)}`)).toBeInTheDocument()
    expect(dan.queryByRole('button')).not.toBeInTheDocument()
  })

  it('doubles only the chosen limit and updates the numbers', async () => {
    const store = mockUsage(person('c1', 'Cara Full', 200), person('c2', 'Dan Other', 195))
    renderWithQueryClient(<AdminUploadsPage />)

    await userEvent.click(await doubleButton('Cara Full'))

    const cara = within(await rowOf('Cara Full'))
    expect(await cara.findByText('200 MB of 400 MB')).toBeInTheDocument()
    expect(cara.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '50')
    expect(cara.getByText(/Doubled until/)).toBeInTheDocument()
    expect(within(await rowOf('Dan Other')).getByText('195 MB of 200 MB')).toBeInTheDocument()
    expect(store.doubled).toEqual(['c1'])
  })

  it('says so when the person is gone, and refreshes the list', async () => {
    const store = mockUsage(person('c1', 'Cara Full', 200))
    renderWithQueryClient(<AdminUploadsPage />)
    const button = await doubleButton('Cara Full')
    store.people = []

    await userEvent.click(button)

    expect(await screen.findByText('This user no longer exists.')).toBeInTheDocument()
    expect(await screen.findByText('Nobody has reached their limit.')).toBeInTheDocument()
  })

  it('offers to try again when loading fails', async () => {
    server.use(http.get(`${API}/api/admin/upload-usage`, () => new HttpResponse(null, { status: 403 })))
    renderWithQueryClient(<AdminUploadsPage />)
    const retry = await screen.findByRole('button', { name: 'Try again' })
    mockUsage()

    await userEvent.click(retry)

    await waitFor(() => expect(screen.getByText('Nobody has reached their limit.')).toBeInTheDocument())
  })
})

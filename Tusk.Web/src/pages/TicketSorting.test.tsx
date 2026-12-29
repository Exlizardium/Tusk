import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { describe, expect, it } from 'vitest'
import { renderWithQueryClient } from '../test/render'
import { mockTickets, ticket } from '../test/tickets'
import MyTicketsPage from './MyTicketsPage'
import QueuePage from './QueuePage'

function CurrentUrl() {
  const { pathname, search } = useLocation()
  return <output>{pathname + search}</output>
}

const currentUrl = () => screen.getByRole('status').textContent
const header = (name: string) => screen.getByRole('columnheader', { name })
const clickHeader = (name: string) => userEvent.click(screen.getByRole('button', { name }))

function renderPage(path: string) {
  return renderWithQueryClient(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/my-tickets" element={<MyTicketsPage />} />
        <Route path="/queue" element={<QueuePage />} />
      </Routes>
      <CurrentUrl />
    </MemoryRouter>,
  )
}

const many = Array.from({ length: 45 }, (_, index) => ticket(index + 1))

describe('ticket sorting', () => {
  it.each([
    ['/my-tickets', 'descending'],
    ['/queue', 'ascending'],
  ])('%s starts sorted by created, %s', async (path, direction) => {
    mockTickets(path === '/queue' ? '/api/tickets' : '/api/tickets/mine', many)
    renderPage(path)

    await screen.findByText('45 tickets')
    expect(header('Created')).toHaveAttribute('aria-sort', direction)
    expect(header('Priority')).not.toHaveAttribute('aria-sort')
  })

  it.each([
    ['Title', 'title', ''],
    ['Status', 'status', ''],
    ['Priority', 'priority', ''],
    ['Project', 'project', ''],
    ['Customer', 'customer', ''],
    ['Assigned to', 'assignedTo', 'assignedTo=all&'],
  ])('sorts by %s, and reverses on a second click', async (label, column, filter) => {
    const requests = mockTickets('/api/tickets', many)
    renderPage(`/queue?${filter}`)
    await screen.findByText('45 tickets')

    await clickHeader(label)
    expect(header(label)).toHaveAttribute('aria-sort', 'ascending')
    expect(currentUrl()).toBe(`/queue?${filter}sort=${column}`)
    await waitFor(() => expect(requests.at(-1)).toMatch(new RegExp(`&sortBy=${column}$`)))

    await clickHeader(label)
    expect(header(label)).toHaveAttribute('aria-sort', 'descending')
    expect(currentUrl()).toBe(`/queue?${filter}sort=${column}&order=desc`)
    await waitFor(() => expect(requests.at(-1)).toMatch(new RegExp(`&sortBy=${column}&descending=true$`)))
  })

  it('reverses created, then returns to the usual order with a clean address', async () => {
    const requests = mockTickets('/api/tickets/mine', many)
    renderPage('/my-tickets')
    await screen.findByText('45 tickets')

    await clickHeader('Created')
    expect(header('Created')).toHaveAttribute('aria-sort', 'ascending')
    expect(currentUrl()).toBe('/my-tickets?sort=created')
    await waitFor(() => expect(requests.at(-1)).toBe('?page=1&pageSize=20&sortBy=created'))

    await clickHeader('Created')
    expect(header('Created')).toHaveAttribute('aria-sort', 'descending')
    expect(currentUrl()).toBe('/my-tickets')
  })

  it('goes back to page 1 when sorting, and keeps the sorting while paging and filtering', async () => {
    mockTickets('/api/tickets/mine', many)
    renderPage('/my-tickets?page=2&priority=1')
    await screen.findByRole('link', { name: 'Ticket 21' })

    await clickHeader('Status')
    expect(currentUrl()).toBe('/my-tickets?priority=1&sort=status')

    await userEvent.click(await screen.findByRole('link', { name: 'Go to page 3' }))
    expect(currentUrl()).toBe('/my-tickets?priority=1&sort=status&page=3')

    await userEvent.click(screen.getByRole('combobox', { name: 'Priority' }))
    await userEvent.click(screen.getByRole('option', { name: 'All' }))
    expect(currentUrl()).toBe('/my-tickets?sort=status')
  })

  it.each(['?sort=password', '?sort=', '?order=desc'])('ignores the invalid address %s', async (search) => {
    const requests = mockTickets('/api/tickets/mine', many)
    renderPage(`/my-tickets${search}`)

    await screen.findByText('45 tickets')
    expect(requests).toEqual(['?page=1&pageSize=20'])
    expect(header('Created')).toHaveAttribute('aria-sort', 'descending')
  })
})

import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { StrictMode } from 'react'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { describe, expect, it } from 'vitest'
import { RoleType } from '../api/enums'
import { createRoutes } from '../router'
import { createTestQueryClient, renderWithQueryClient } from '../test/render'
import { API, server } from '../test/server'

const LINK = '/confirm-email#userId=u1&token=ab%2Bc%2Fd%3D%3D'

function openLink(path: string, respond: (attempt: number) => Response) {
  const bodies: unknown[] = []
  server.use(
    http.post(`${API}/api/auth/confirm-email`, async ({ request }) => {
      bodies.push(await request.json())
      return respond(bodies.length)
    }),
  )
  const client = createTestQueryClient()
  const router = createMemoryRouter(createRoutes(client), { initialEntries: [path] })
  renderWithQueryClient(
    <StrictMode>
      <RouterProvider router={router} />
    </StrictMode>,
    client,
  )
  return bodies
}

const mockCurrentUser = (respond: () => Response) => server.use(http.get(`${API}/api/auth/me`, respond))

describe('ConfirmEmailPage', () => {
  it('confirms the email once and leads to the login page', async () => {
    mockCurrentUser(() => new HttpResponse(null, { status: 401 }))
    const bodies = openLink(LINK, () => new HttpResponse(null, { status: 204 }))

    expect(await screen.findByText(/Your email is confirmed/)).toBeInTheDocument()
    expect(bodies).toEqual([{ userId: 'u1', token: 'ab+c/d==' }])

    await userEvent.click(screen.getByRole('link', { name: 'Log in' }))
    expect(await screen.findByLabelText('Password')).toBeInTheDocument()
  })

  it('works while someone is logged in', async () => {
    mockCurrentUser(() => HttpResponse.json({ id: 'u2', fullName: 'Bob', email: 'bob@x.test', role: RoleType.Agent }))
    openLink(LINK, () => new HttpResponse(null, { status: 204 }))

    expect(await screen.findByText(/Your email is confirmed/)).toBeInTheDocument()
  })

  it.each([LINK, '/confirm-email'])('says when the link does not work: %s', async (path) => {
    openLink(path, () => new HttpResponse(null, { status: 400 }))

    expect(await screen.findByText(/This link doesn't work anymore/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Log in' })).toHaveAttribute('href', '/login')
  })

  it('can be tried again when the server is down', async () => {
    openLink(LINK, (attempt) => (attempt <= 2 ? HttpResponse.error() : new HttpResponse(null, { status: 204 })))

    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }))

    expect(await screen.findByText(/Your email is confirmed/)).toBeInTheDocument()
  })
})

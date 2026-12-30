import { QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { describe, expect, it } from 'vitest'
import { api } from './api/client'
import { RoleType } from './api/enums'
import { createApp } from './app'
import { API, server } from './test/server'

function mockSession(role: RoleType | null) {
  const session = { loggedIn: role !== null }
  server.use(
    http.get(`${API}/api/auth/me`, () =>
      session.loggedIn
        ? HttpResponse.json({ id: 'u1', fullName: 'Ann Lee', email: 'ann@x.test', role: role ?? RoleType.Customer })
        : new HttpResponse(null, { status: 401 }),
    ),
    http.post(`${API}/api/auth/login`, () => {
      session.loggedIn = true
      return HttpResponse.json({ token: 't', expiration: '2030-01-01T00:00:00Z' })
    }),
    http.post(`${API}/api/auth/logout`, () => {
      session.loggedIn = false
      return new HttpResponse(null, { status: 204 })
    }),
    http.get(`${API}/api/projects`, () =>
      HttpResponse.json({ items: [], page: 1, pageSize: 20, totalCount: 0, totalPages: 0 }),
    ),
    http.get(`${API}/api/tickets`, () =>
      HttpResponse.json({ items: [], page: 1, pageSize: 20, totalCount: 0, totalPages: 0 }),
    ),
    http.get(`${API}/api/tickets/mine`, () =>
      HttpResponse.json({ items: [], page: 1, pageSize: 20, totalCount: 60, totalPages: 3 }),
    ),
    http.get(`${API}/api/probe`, () => new HttpResponse(null, { status: session.loggedIn ? 200 : 401 })),
  )
  return session
}

function renderApp(path: string) {
  const { router, queryClient } = createApp((routes) => createMemoryRouter(routes, { initialEntries: [path] }))
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  const currentUrl = () => router.state.location.pathname + router.state.location.search
  return { queryClient, currentUrl }
}

async function logIn() {
  await userEvent.type(await screen.findByLabelText('Email'), 'ann@x.test')
  await userEvent.type(screen.getByLabelText('Password'), 'Passw0rd!')
  await userEvent.click(screen.getByRole('button', { name: 'Log in' }))
}

describe('when logged out', () => {
  it('sends a protected page to login, and back to that page after logging in', async () => {
    mockSession(null)
    const { currentUrl } = renderApp('/projects/7/tickets?page=2')

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument()
    expect(screen.queryByText(/session has expired/)).not.toBeInTheDocument()
    await logIn()

    expect(await screen.findByRole('button', { name: 'Log out' })).toBeInTheDocument()
    expect(currentUrl()).toBe('/projects/7/tickets?page=2')
  })

  it('goes to projects after a plain login', async () => {
    mockSession(null)
    const { currentUrl } = renderApp('/login')

    await logIn()

    expect(await screen.findByRole('heading', { name: 'Projects' })).toBeInTheDocument()
    expect(currentUrl()).toBe('/projects')
  })

  it('ignores a return address on another site', async () => {
    mockSession(null)
    const { currentUrl } = renderApp('/login?returnTo=//evil.example/projects')

    await logIn()

    expect(await screen.findByRole('heading', { name: 'Projects' })).toBeInTheDocument()
    expect(currentUrl()).toBe('/projects')
  })

  it('keeps the return address when switching to register', async () => {
    mockSession(null)
    const { currentUrl } = renderApp('/my-tickets')

    await userEvent.click(await screen.findByRole('link', { name: 'Register' }))

    expect(await screen.findByRole('heading', { name: 'Register' })).toBeInTheDocument()
    expect(currentUrl()).toBe('/register?returnTo=%2Fmy-tickets')
  })

  it('shows an error page, not the login page, when the server is down', async () => {
    server.use(http.get(`${API}/api/auth/me`, () => HttpResponse.error()))
    renderApp('/projects')

    expect(await screen.findByText(/Can't reach the server/, undefined, { timeout: 4000 })).toBeInTheDocument()
    expect(screen.queryByLabelText('Password')).not.toBeInTheDocument()
  })
})

describe('when logged in', () => {
  it.each(['/login', '/register'])('sends %s to projects', async (path) => {
    mockSession(RoleType.Customer)
    const { currentUrl } = renderApp(path)

    expect(await screen.findByRole('heading', { name: 'Projects' })).toBeInTheDocument()
    expect(currentUrl()).toBe('/projects')
  })

  it.each([
    [RoleType.Customer, ['Projects', 'My tickets']],
    [RoleType.Agent, ['Projects', 'My tickets', 'Assigned', 'Queue']],
    [RoleType.Admin, ['Projects', 'My tickets', 'Assigned', 'Queue', 'Admin']],
  ])('shows role %i only the links it can use', async (role, expected) => {
    mockSession(role)
    renderApp('/projects')

    await screen.findByText('Ann Lee')

    const links = screen.getAllByRole('link').map((link) => link.textContent)
    expect(links).toEqual(['Tusk', ...expected, 'Ann Lee'])
  })

  it.each([
    [RoleType.Customer, '/assigned-tickets', false],
    [RoleType.Customer, '/queue', false],
    [RoleType.Customer, '/admin/users', false],
    [RoleType.Agent, '/queue', true],
    [RoleType.Agent, '/admin/projects', false],
    [RoleType.Agent, '/admin/uploads', false],
    [RoleType.Admin, '/admin/uploads', true],
    [RoleType.Admin, '/queue', true],
    [RoleType.Admin, '/admin/users', true],
  ])('role %i opening %s: allowed = %s', async (role, path, allowed) => {
    mockSession(role)
    renderApp(path)

    await screen.findByText('Ann Lee')

    const denied = screen.queryByRole('heading', { name: "You can't open this page" })
    if (allowed) expect(denied).not.toBeInTheDocument()
    else expect(denied).toBeInTheDocument()
  })

  it('logs out and goes to the login page without a return address', async () => {
    const session = mockSession(RoleType.Customer)
    const { currentUrl } = renderApp('/my-tickets')

    await userEvent.click(await screen.findByRole('button', { name: 'Log out' }))

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument()
    expect(currentUrl()).toBe('/login')
    expect(session.loggedIn).toBe(false)
    expect(screen.queryByText(/session has expired/)).not.toBeInTheDocument()
  })

  it('stays logged in and shows the error when logging out fails', async () => {
    mockSession(RoleType.Customer)
    server.use(http.post(`${API}/api/auth/logout`, () => HttpResponse.error()))
    const { currentUrl } = renderApp('/my-tickets')

    await userEvent.click(await screen.findByRole('button', { name: 'Log out' }))

    expect(await screen.findByRole('alert')).toHaveTextContent("Can't reach the server")
    expect(currentUrl()).toBe('/my-tickets')
  })
})

describe('when the session expires', () => {
  const probe = { queryKey: ['probe'], queryFn: () => api.get('/api/probe') }

  it.each(['query', 'mutation'])('a 401 from a %s leads to login with a message, then back', async (kind) => {
    const session = mockSession(RoleType.Customer)
    const { queryClient, currentUrl } = renderApp('/my-tickets?page=3')
    await screen.findByText('Ann Lee')

    session.loggedIn = false
    await act(async () => {
      if (kind === 'query') await queryClient.fetchQuery(probe).catch(() => {})
      else await queryClient.getMutationCache().build(queryClient, { mutationFn: probe.queryFn }).execute(undefined).catch(() => {})
    })

    expect(await screen.findByText(/session has expired/)).toBeInTheDocument()
    expect(currentUrl()).toBe('/login?returnTo=%2Fmy-tickets%3Fpage%3D3')
    await logIn()
    await waitFor(() => expect(currentUrl()).toBe('/my-tickets?page=3'))
  })

  it('goes to login even with a half-filled form open', async () => {
    const session = mockSession(RoleType.Customer)
    server.use(
      http.get(`${API}/api/projects/7`, () =>
        HttpResponse.json({ id: 7, version: 1, name: 'Website', description: null, createdAt: '2026-01-01T12:00:00Z', createdById: null }),
      ),
    )
    const { queryClient, currentUrl } = renderApp('/projects/7/tickets/new')
    await userEvent.type(await screen.findByLabelText('Title'), 'Half done')

    session.loggedIn = false
    await act(async () => {
      await queryClient.fetchQuery(probe).catch(() => {})
    })

    expect(await screen.findByText(/session has expired/)).toBeInTheDocument()
    expect(currentUrl()).toBe('/login?returnTo=%2Fprojects%2F7%2Ftickets%2Fnew')
  })

  it('does not log out on a 403', async () => {
    mockSession(RoleType.Customer)
    server.use(http.get(`${API}/api/probe`, () => new HttpResponse(null, { status: 403 })))
    const { queryClient, currentUrl } = renderApp('/my-tickets')
    await screen.findByText('Ann Lee')

    await act(async () => {
      await queryClient.fetchQuery(probe).catch(() => {})
    })

    expect(currentUrl()).toBe('/my-tickets')
    expect(screen.getByRole('button', { name: 'Log out' })).toBeInTheDocument()
  })
})

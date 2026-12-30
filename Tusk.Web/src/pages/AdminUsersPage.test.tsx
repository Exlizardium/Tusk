import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { describe, expect, it } from 'vitest'
import { currentUserQuery } from '../api/auth'
import { RoleType } from '../api/enums'
import type { UserWithRoleDto } from '../api/types'
import { createTestQueryClient, renderWithQueryClient } from '../test/render'
import { API, server } from '../test/server'
import AdminUsersPage from './AdminUsersPage'

const me: UserWithRoleDto = { id: 'u1', fullName: 'Ann Lee', email: 'ann@x.test', role: RoleType.Admin }
const adam: UserWithRoleDto = { id: 'a1', fullName: 'Adam Agent', email: 'adam@x.test', role: RoleType.Agent }

function mockUsers(...users: UserWithRoleDto[]) {
  const store = { users, requests: [] as string[], changes: [] as unknown[] }
  server.use(
    http.get(`${API}/api/admin/users-with-roles`, ({ request }) => {
      const { search, searchParams } = new URL(request.url)
      store.requests.push(search)
      const text = searchParams.get('search') ?? ''
      const items = store.users.filter(
        ({ email, role }) =>
          email.includes(text) && (!searchParams.has('role') || role === Number(searchParams.get('role'))),
      )
      return HttpResponse.json({ items, page: 1, pageSize: 20, totalCount: items.length, totalPages: 3 })
    }),
    http.put(`${API}/api/admin/users/:id/role`, async ({ request, params }) => {
      const { role } = (await request.json()) as { role: RoleType }
      store.changes.push([params.id, role])
      store.users = store.users.map((user) => (user.id === params.id ? { ...user, role } : user))
      return HttpResponse.json(store.users.find(({ id }) => id === params.id))
    }),
    http.get(`${API}/api/auth/me`, () => HttpResponse.json(store.users.find(({ id }) => id === me.id))),
  )
  return store
}

function renderPage(url = '/admin/users') {
  const client = createTestQueryClient()
  client.setQueryData(currentUserQuery.queryKey, me)
  const router = createMemoryRouter([{ path: '/admin/users', element: <AdminUsersPage /> }], { initialEntries: [url] })
  renderWithQueryClient(<RouterProvider router={router} />, client)
  return { client, router, search: () => router.state.location.search }
}

async function pickRole(name: string, role: string) {
  await userEvent.click(await screen.findByRole('combobox', { name: `Role of ${name}` }))
  await userEvent.click(await screen.findByRole('option', { name: role }))
}

const roleOf = (name: string) => screen.getByRole('combobox', { name: `Role of ${name}`, hidden: true })
const searchField = () => screen.getByLabelText('Name or email')

describe('AdminUsersPage', () => {
  it('shows everyone with their role', async () => {
    mockUsers(me, adam, { id: 'n1', fullName: 'Nora None', email: 'nora@x.test', role: null })
    renderPage()

    const row = (await screen.findByRole('combobox', { name: 'Role of Adam Agent' })).closest('tr')!
    expect(within(row).getByTitle('Adam Agent')).toBeInTheDocument()
    expect(within(row).getAllByTitle('adam@x.test')).not.toHaveLength(0)
    expect(roleOf('Adam Agent')).toHaveTextContent('Agent')
    expect(roleOf('Nora None')).toHaveTextContent('No role')
  })

  it('changes a role only after confirming', async () => {
    const store = mockUsers(me, adam)
    renderPage()

    await pickRole('Adam Agent', 'Customer')
    const dialog = await screen.findByRole('dialog', { name: 'Make Adam Agent a customer?' })
    expect(dialog).toHaveTextContent('go back to the queue')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(store.changes).toEqual([])
    expect(roleOf('Adam Agent')).toHaveTextContent('Agent')

    await pickRole('Adam Agent', 'Customer')
    await userEvent.click(await screen.findByRole('button', { name: 'Change role' }))

    await waitFor(() => expect(roleOf('Adam Agent')).toHaveTextContent('Customer'))
    expect(store.changes).toEqual([['a1', RoleType.Customer]])
  })

  it('warns an admin about losing their own access and refreshes their session', async () => {
    mockUsers(me, adam)
    const { client } = renderPage()

    await pickRole('Ann Lee', 'Agent')
    const dialog = await screen.findByRole('dialog', { name: 'Make yourself an agent?' })
    expect(dialog).toHaveTextContent("You'll lose access to the admin pages.")
    await userEvent.click(within(dialog).getByRole('button', { name: 'Change role' }))

    await waitFor(() => expect(client.getQueryData(currentUserQuery.queryKey)?.role).toBe(RoleType.Agent))
  })

  it('shows why a role change was refused, and nothing changes', async () => {
    mockUsers(me)
    const reason = 'This is the only admin. Make someone else an admin first.'
    server.use(
      http.put(
        `${API}/api/admin/users/:id/role`,
        () => new HttpResponse(reason, { status: 409, headers: { 'Content-Type': 'text/plain' } }),
      ),
    )
    renderPage()

    await pickRole('Ann Lee', 'Customer')
    await userEvent.click(await screen.findByRole('button', { name: 'Change role' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(reason)
    expect(roleOf('Ann Lee')).toHaveTextContent('Admin')
  })
})

describe('finding users', () => {
  it('searches once typing pauses, from page 1, and keeps the role filter', async () => {
    const store = mockUsers(me, adam)
    const { search } = renderPage('/admin/users?role=1&page=2')
    await screen.findByText('Adam Agent')
    store.requests.length = 0

    await userEvent.type(searchField(), 'adam')

    await waitFor(() => expect(search()).toBe('?role=1&search=adam'))
    await waitFor(() => expect(store.requests).toEqual(['?page=1&pageSize=20&search=adam&role=1']))
    expect(searchField()).toHaveValue('adam')
  })

  it('filters by role and keeps the search', async () => {
    mockUsers(me, adam)
    const { search } = renderPage('/admin/users?search=x.test')
    await screen.findByText('Ann Lee')

    await userEvent.click(screen.getByRole('combobox', { name: 'Role' }))
    await userEvent.click(await screen.findByRole('option', { name: 'Agent' }))

    await waitFor(() => expect(screen.queryByText('Ann Lee')).not.toBeInTheDocument())
    expect(screen.getByText('Adam Agent')).toBeInTheDocument()
    expect(search()).toBe('?search=x.test&role=1')
  })

  it('follows the address when it changes elsewhere, also back to an earlier search', async () => {
    mockUsers(me, adam)
    const { router, search } = renderPage()
    await screen.findByText('Adam Agent')
    await userEvent.type(searchField(), 'ann')
    await waitFor(() => expect(screen.queryByText('Adam Agent')).not.toBeInTheDocument())
    expect(search()).toBe('?search=ann')

    await act(() => router.navigate('/admin/users'))
    expect(searchField()).toHaveValue('')

    await act(() => router.navigate(-1))
    expect(searchField()).toHaveValue('ann')
    expect(search()).toBe('?search=ann')
  })

  it('says so when nobody matches', async () => {
    mockUsers(me)
    renderPage('/admin/users?search=zzz')

    expect(await screen.findByText('Nobody found.')).toBeInTheDocument()
    expect(searchField()).toHaveValue('zzz')
  })
})

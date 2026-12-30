import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { describe, expect, it } from 'vitest'
import { currentUserQuery } from '../api/auth'
import { LabelColor, RoleType } from '../api/enums'
import type { LabelListItemDto, SaveLabelDto } from '../api/types'
import { createTestQueryClient, renderWithQueryClient } from '../test/render'
import { API, server } from '../test/server'
import { mockAssignableUsers, mockTickets, ticket } from '../test/tickets'
import { currentUser } from '../test/users'
import AdminLabelsPage from './AdminLabelsPage'
import AssignedTicketsPage from './AssignedTicketsPage'
import QueuePage from './QueuePage'
import TicketDetailPage from './TicketDetailPage'
import TicketListPage from './TicketListPage'

const bug: LabelListItemDto = { id: 1, name: 'Bug', color: LabelColor.Clay, ticketCount: 2 }
const billing: LabelListItemDto = { id: 2, name: 'Billing', color: LabelColor.River, ticketCount: 0 }

function mockLabels(...labels: LabelListItemDto[]) {
  const store = { labels, saves: [] as unknown[] }
  server.use(
    http.get(`${API}/api/labels`, () => HttpResponse.json(store.labels)),
    http.post(`${API}/api/labels`, async ({ request }) => {
      const body = (await request.json()) as SaveLabelDto
      store.saves.push(body)
      if (store.labels.some(({ name }) => name === body.name)) {
        return HttpResponse.text("There's already a label with this name.", { status: 409 })
      }
      store.labels = [...store.labels, { ...body, id: 9, ticketCount: 0 }]
      return HttpResponse.json({ ...body, id: 9 }, { status: 201 })
    }),
    http.put(`${API}/api/labels/:id`, async ({ request, params }) => {
      const body = (await request.json()) as SaveLabelDto
      store.saves.push(body)
      store.labels = store.labels.map((label) => (String(label.id) === params.id ? { ...label, ...body } : label))
      return HttpResponse.json({ ...body, id: Number(params.id) })
    }),
    http.delete(`${API}/api/labels/:id`, ({ params }) => {
      store.labels = store.labels.filter((label) => String(label.id) !== params.id)
      return new HttpResponse(null, { status: 204 })
    }),
  )
  return store
}

function renderPage(path: string, role: RoleType = RoleType.Admin) {
  const client = createTestQueryClient()
  client.setQueryData(currentUserQuery.queryKey, currentUser({ role }))
  const router = createMemoryRouter(
    [
      { path: '/admin/labels', element: <AdminLabelsPage /> },
      { path: '/queue', element: <QueuePage /> },
      { path: '/assigned-tickets', element: <AssignedTicketsPage /> },
      { path: '/projects/:projectId/tickets', element: <TicketListPage /> },
      { path: '/projects/:projectId/tickets/:ticketId', element: <TicketDetailPage /> },
    ],
    { initialEntries: [path] },
  )
  renderWithQueryClient(<RouterProvider router={router} />, client)
  return router
}

const click = async (name: string) => userEvent.click(await screen.findByRole('button', { name }))
const waitForClosed = () => waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

describe('AdminLabelsPage', () => {
  it('creates a label with a color', async () => {
    const store = mockLabels()
    renderPage('/admin/labels')
    expect(await screen.findByText('There are no labels yet.')).toBeInTheDocument()

    await click('New label')
    await userEvent.type(screen.getByLabelText('Name'), ' Bug ')
    await userEvent.click(screen.getByRole('radio', { name: 'Moss' }))
    await click('Create label')

    await waitForClosed()
    expect(await screen.findByRole('cell', { name: 'Bug' })).toBeInTheDocument()
    expect(store.saves).toEqual([{ name: 'Bug', color: LabelColor.Moss }])
  })

  it('explains what is wrong with a name', async () => {
    const store = mockLabels(bug)
    renderPage('/admin/labels')

    await click('New label')
    await click('Create label')
    expect(await screen.findByText('Enter a name.')).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Name'), 'x'.repeat(31))
    expect(await screen.findByText('Use at most 30 characters.')).toBeInTheDocument()
    expect(store.saves).toEqual([])

    await userEvent.clear(screen.getByLabelText('Name'))
    await userEvent.type(screen.getByLabelText('Name'), 'Bug')
    await click('Create label')
    expect(await screen.findByText("There's already a label with this name.")).toBeInTheDocument()
  })

  it('edits a label', async () => {
    const store = mockLabels(bug, billing)
    renderPage('/admin/labels')

    await click('Edit Bug')
    expect(screen.getByRole('radio', { name: 'Clay' })).toBeChecked()
    await userEvent.type(screen.getByLabelText('Name'), 's')
    await click('Save')

    await waitForClosed()
    expect(await screen.findByRole('cell', { name: 'Bugs' })).toBeInTheDocument()
    expect(store.saves).toEqual([{ name: 'Bugs', color: LabelColor.Clay }])
  })

  it('asks before throwing away what you typed', async () => {
    mockLabels(bug)
    renderPage('/admin/labels')

    await click('Edit Bug')
    await userEvent.type(screen.getByLabelText('Name'), 's')
    await click('Cancel')

    expect(await screen.findByText('Discard your changes?')).toBeInTheDocument()
  })

  it('says how many tickets lose a label before deleting it', async () => {
    mockLabels(bug, billing)
    renderPage('/admin/labels')

    await click('Delete Billing')
    expect(screen.getByText('No ticket uses it.')).toBeInTheDocument()
    await click('Keep it')
    await waitForClosed()
    await click('Delete Bug')
    expect(screen.getByText(/removed from 2 tickets/)).toBeInTheDocument()
    await click('Delete')

    await waitForClosed()
    await waitFor(() => expect(screen.queryByRole('cell', { name: 'Bug' })).not.toBeInTheDocument())
    expect(screen.getByRole('cell', { name: 'Billing' })).toBeInTheDocument()
  })
})

describe('labels in ticket lists', () => {
  it.each([
    ['/queue', '/api/tickets'],
    ['/assigned-tickets', '/api/tickets/assigned'],
    ['/projects/7/tickets', '/api/projects/7/tickets'],
  ])('%s shows them and filters by one', async (page, path) => {
    mockLabels(billing, bug)
    mockAssignableUsers()
    server.use(http.get(`${API}/api/projects/7`, () => HttpResponse.json({ id: 7, version: 1, name: 'Website' })))
    const requests = mockTickets(path, [ticket(1, { labels: [bug] }), ticket(2)])
    const router = renderPage(page)

    const row = (await screen.findByRole('link', { name: 'Ticket 1' })).closest('tr')!
    expect(within(row).getByText('Bug')).toBeInTheDocument()
    await userEvent.click(await screen.findByRole('combobox', { name: 'Label' }))
    await userEvent.click(screen.getByRole('option', { name: 'Bug' }))

    await waitFor(() => expect(screen.queryByRole('link', { name: 'Ticket 2' })).not.toBeInTheDocument())
    expect(router.state.location.search).toBe('?label=1')
    expect(requests.at(-1)).toContain('labelId=1')

    await userEvent.click(screen.getByRole('combobox', { name: 'Label' }))
    await userEvent.click(screen.getByRole('option', { name: 'Billing' }))
    expect(await screen.findByText('No tickets match these filters.')).toBeInTheDocument()
  })

  it('has no filter while there are no labels', async () => {
    mockAssignableUsers()
    mockTickets('/api/tickets', [ticket(1)])
    renderPage('/queue')
    await screen.findByRole('link', { name: 'Ticket 1' })

    expect(screen.queryByRole('combobox', { name: 'Label' })).not.toBeInTheDocument()
  })

  it('has no filter for customers, not even through the address', async () => {
    mockLabels(bug)
    server.use(http.get(`${API}/api/projects/7`, () => HttpResponse.json({ id: 7, version: 1, name: 'Website' })))
    const requests = mockTickets('/api/projects/7/tickets', [ticket(1)])
    renderPage('/projects/7/tickets?label=1', RoleType.Customer)
    await screen.findByRole('link', { name: 'Ticket 1' })

    expect(screen.queryByRole('combobox', { name: 'Label' })).not.toBeInTheDocument()
    expect(requests).toEqual(['?page=1&pageSize=20'])
  })
})

describe('labels on the ticket page', () => {
  const url = `${API}/api/projects/7/tickets/12`

  function mockTicket(...labels: LabelListItemDto[]) {
    const store = { ticket: ticket(12, { labels }), all: mockLabels(billing, bug) }
    server.use(
      http.get(url, () => HttpResponse.json(store.ticket)),
      http.get(`${API}/api/tickets/12/comments`, () => HttpResponse.json([])),
      http.put(`${url}/labels/:id`, ({ params }) => {
        const added = store.all.labels.find(({ id }) => String(id) === params.id)!
        store.ticket = { ...store.ticket, labels: [...store.ticket.labels, added] }
        return HttpResponse.json(store.ticket)
      }),
      http.delete(`${url}/labels/:id`, ({ params }) => {
        store.ticket = { ...store.ticket, labels: store.ticket.labels.filter(({ id }) => String(id) !== params.id) }
        return HttpResponse.json(store.ticket)
      }),
    )
    return store
  }

  const shown = () => screen.getByText('Labels', { selector: 'dt' }).nextElementSibling
  const option = (name: string) => screen.findByRole('menuitemcheckbox', { name })

  it('puts labels on and takes them off, with the menu staying open', async () => {
    mockTicket(bug)
    renderPage('/projects/7/tickets/12', RoleType.Agent)

    await click('Edit labels')
    expect(await option('Bug')).toBeChecked()
    expect(await option('Billing')).not.toBeChecked()
    await userEvent.click(await option('Billing'))
    await waitFor(async () => expect(await option('Billing')).toBeChecked())
    await userEvent.click(await option('Bug'))

    await waitFor(async () => expect(await option('Bug')).not.toBeChecked())
    expect(shown()).toHaveTextContent('Billing')
    expect(shown()).not.toHaveTextContent('Bug')
  })

  it('shows why a label could not be added', async () => {
    mockTicket()
    server.use(
      http.put(`${url}/labels/:id`, () =>
        HttpResponse.json({ status: 404, title: 'This label no longer exists.' }, { status: 404 }),
      ),
    )
    renderPage('/projects/7/tickets/12', RoleType.Agent)

    await click('Edit labels')
    await userEvent.click(await option('Bug'))

    expect(await screen.findByText('This label no longer exists.')).toBeInTheDocument()
    expect(shown()).toHaveTextContent('None')
  })

  it('shows nothing about labels to customers', async () => {
    mockTicket()
    renderPage('/projects/7/tickets/12', RoleType.Customer)
    await screen.findByRole('heading', { name: 'Ticket 12' })

    expect(screen.queryByText('Labels')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Edit labels' })).not.toBeInTheDocument()
  })
})

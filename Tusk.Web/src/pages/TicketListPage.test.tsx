import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { beforeEach, describe, expect, it } from 'vitest'
import { currentUserQuery } from '../api/auth'
import { RoleType, TicketPriority, TicketStatus } from '../api/enums'
import type { TicketDto } from '../api/types'
import { createTestQueryClient, renderWithQueryClient } from '../test/render'
import { API, server } from '../test/server'
import { mockAssignableUsers, mockTickets as mockTicketsAt, ticket } from '../test/tickets'
import { currentUser } from '../test/users'
import TicketListPage from './TicketListPage'

const mockTickets = (tickets: TicketDto[]) => mockTicketsAt('/api/projects/7/tickets', tickets)

function CurrentUrl() {
  const { pathname, search } = useLocation()
  return <output>{pathname + search}</output>
}

const currentUrl = () => screen.getByRole('status').textContent

function renderPage(search = '', role: RoleType = RoleType.Agent) {
  const client = createTestQueryClient()
  client.setQueryData(currentUserQuery.queryKey, currentUser({ role }))
  return renderWithQueryClient(
    <MemoryRouter initialEntries={[`/projects/7/tickets${search}`]}>
      <Routes>
        <Route path="/projects/:projectId/tickets" element={<TicketListPage />} />
        <Route path="/projects/:projectId/tickets/:ticketId" element={<p>Ticket page</p>} />
      </Routes>
      <CurrentUrl />
    </MemoryRouter>,
    client,
  )
}

async function choose(filter: string, option: string) {
  await userEvent.click(screen.getByRole('combobox', { name: filter }))
  await userEvent.click(screen.getByRole('option', { name: option }))
}

beforeEach(() => {
  server.use(
    http.get(`${API}/api/projects/7`, () =>
      HttpResponse.json({
        id: 7,
        version: 1,
        name: 'Website',
        description: null,
        createdAt: '2026-01-01T12:00:00Z',
        createdById: null,
      }),
    ),
  )
})

beforeEach(mockAssignableUsers)

describe('TicketListPage', () => {
  it('shows the project name and the ticket details', async () => {
    mockTickets([
      ticket(1, {
        title: 'Login is broken',
        status: TicketStatus.InProgress,
        priority: TicketPriority.Critical,
        assignedToName: 'Adam Agent',
      }),
    ])
    renderPage()

    expect(await screen.findByRole('heading', { name: 'Website' })).toBeInTheDocument()
    const row = (await screen.findByRole('link', { name: 'Login is broken' })).closest('tr')!
    for (const text of ['In progress', 'Critical', 'Cara Customer', 'Adam Agent', /2026/]) {
      expect(within(row).getByText(text)).toBeInTheDocument()
    }
  })

  it('says when nobody is assigned', async () => {
    mockTickets([ticket(1)])
    renderPage()

    expect(await screen.findByText('Unassigned')).toBeInTheDocument()
  })

  it.each([
    [RoleType.Customer, 0],
    [RoleType.Agent, 1],
    [RoleType.Admin, 1],
  ])('role %i sees %i customer column', async (role, count) => {
    mockTickets([ticket(1)])
    renderPage('', role)

    await screen.findByRole('link', { name: 'Ticket 1' })
    expect(screen.queryAllByRole('columnheader', { name: 'Customer' })).toHaveLength(count)
    expect(screen.queryAllByText('Cara Customer')).toHaveLength(count)
    expect(screen.queryByRole('columnheader', { name: 'Project' })).not.toBeInTheDocument()
  })

  it('sorts by customer, and reverses on a second click', async () => {
    const requests = mockTickets([ticket(1)])
    renderPage()

    await userEvent.click(await screen.findByRole('button', { name: 'Customer' }))
    expect(currentUrl()).toBe('/projects/7/tickets?sort=customer')
    await waitFor(() => expect(requests.at(-1)).toMatch(/&sortBy=customer$/))

    await userEvent.click(screen.getByRole('button', { name: 'Customer' }))
    expect(currentUrl()).toBe('/projects/7/tickets?sort=customer&order=desc')
    await waitFor(() => expect(requests.at(-1)).toMatch(/&sortBy=customer&descending=true$/))
  })

  it.each(['Login is broken', 'Unassigned'])('opens the ticket when clicking %j in a row', async (text) => {
    mockTickets([ticket(12, { title: 'Login is broken' })])
    renderPage()

    await userEvent.click(await screen.findByText(text))

    expect(screen.getByText('Ticket page')).toBeInTheDocument()
    expect(currentUrl()).toBe('/projects/7/tickets/12')
  })

  it('links to the create page', async () => {
    mockTickets([])
    renderPage()

    expect(await screen.findByRole('link', { name: 'New ticket' })).toHaveAttribute('href', '/projects/7/tickets/new')
    expect(await screen.findByText('There are no tickets yet.')).toBeInTheDocument()
  })

  it.each([400, 404])('says the project was not found on a %i', async (status) => {
    mockTickets([])
    server.use(http.get(`${API}/api/projects/7`, () => new HttpResponse(null, { status })))
    renderPage()

    expect(await screen.findByRole('heading', { name: 'Project not found' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'New ticket' })).not.toBeInTheDocument()
  })

  it('shows the error with a retry when the tickets fail to load', async () => {
    server.use(http.get(`${API}/api/projects/7/tickets`, () => new HttpResponse(null, { status: 403 })))
    renderPage()

    expect(await screen.findByRole('alert')).toHaveTextContent("You don't have permission to do that.")

    mockTickets([ticket(1)])
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('link', { name: 'Ticket 1' })).toBeInTheDocument()
  })
})

describe('TicketListPage filters', () => {
  const mixed = [
    ticket(1, { status: TicketStatus.Open, priority: TicketPriority.Low }),
    ticket(2, { status: TicketStatus.Closed, priority: TicketPriority.Low }),
    ticket(3, { status: TicketStatus.Closed, priority: TicketPriority.High }),
  ]

  it('filters by status and priority together, and back to all', async () => {
    const requests = mockTickets(mixed)
    renderPage()
    await screen.findByRole('link', { name: 'Ticket 1' })

    await choose('Status', 'Closed')
    await choose('Priority', 'Low')

    expect(await screen.findByRole('link', { name: 'Ticket 2' })).toBeInTheDocument()
    expect(currentUrl()).toBe('/projects/7/tickets?status=3&priority=0')
    expect(requests.at(-1)).toBe('?page=1&pageSize=20&status=3&priority=0')
    await screen.findByText('1 ticket')
    expect(screen.queryByRole('link', { name: 'Ticket 3' })).not.toBeInTheDocument()

    await choose('Status', 'All')
    await choose('Priority', 'All')
    expect(currentUrl()).toBe('/projects/7/tickets')
    expect(await screen.findByText('3 tickets')).toBeInTheDocument()
  })

  it('applies the filters given in the address', async () => {
    mockTickets(mixed)
    renderPage('?status=0')

    expect(await screen.findByRole('link', { name: 'Ticket 1' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Ticket 2' })).not.toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Status' })).toHaveTextContent('Open')
  })

  it.each(['?status=2', '?status=abc', '?priority=99', '?status='])('ignores the invalid filter %s', async (search) => {
    const requests = mockTickets(mixed)
    renderPage(search)

    expect(await screen.findByText('3 tickets')).toBeInTheDocument()
    expect(requests).toEqual(['?page=1&pageSize=20'])
  })

  it('returns to page 1 when a filter changes, and keeps filters when paging', async () => {
    mockTickets(Array.from({ length: 45 }, (_, index) => ticket(index + 1, { status: TicketStatus.Closed })))
    renderPage('?page=2')
    await screen.findByRole('link', { name: 'Ticket 21' })

    await choose('Status', 'Closed')
    expect(currentUrl()).toBe('/projects/7/tickets?status=3')
    await screen.findByRole('link', { name: 'Ticket 1' })

    await userEvent.click(screen.getByRole('link', { name: 'Go to page 3' }))
    expect(await screen.findByRole('link', { name: 'Ticket 45' })).toBeInTheDocument()
    expect(currentUrl()).toBe('/projects/7/tickets?status=3&page=3')
  })

  it('says when no ticket matches the filters', async () => {
    mockTickets(mixed)
    renderPage('?priority=3')

    expect(await screen.findByText('No tickets match these filters.')).toBeInTheDocument()
  })
})

describe('filtering by person', () => {
  it('lets staff see the tickets of one person', async () => {
    const requests = mockTickets([
      ticket(1),
      ticket(2, { assignedToId: 'a1', assignedToName: 'Adam Agent' }),
    ])
    renderPage()
    await screen.findByText('2 tickets')

    await userEvent.click(screen.getByRole('combobox', { name: 'Assigned to' }))
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'All',
      'Unassigned',
      'Adam Agent',
      'Ann Lee',
      'Bea Boss',
    ])
    await userEvent.click(screen.getByRole('option', { name: 'Adam Agent' }))

    expect(await screen.findByText('1 ticket')).toBeInTheDocument()
    expect(requests.at(-1)).toBe('?page=1&pageSize=20&assignedToId=a1')
  })

  it('adds the email when two people have the same name', async () => {
    server.use(
      http.get(`${API}/api/users/assignable`, () =>
        HttpResponse.json([
          { id: 'a1', fullName: 'Adam Agent', email: 'adam@x.test' },
          { id: 'a2', fullName: 'Adam Agent', email: 'adam2@x.test' },
          { id: 'b1', fullName: 'Bea Boss', email: 'bea@x.test' },
        ]),
      ),
    )
    mockTickets([ticket(1)])
    renderPage()
    await screen.findByText('1 ticket')

    await userEvent.click(screen.getByRole('combobox', { name: 'Assigned to' }))

    expect(screen.getAllByRole('option').slice(2).map((option) => option.textContent)).toEqual([
      'Adam Agent (adam@x.test)',
      'Adam Agent (adam2@x.test)',
      'Bea Boss',
    ])
  })

  it("isn't offered to customers, who can't see the list of staff", async () => {
    const requests = mockTickets([ticket(1)])
    renderPage('?assignedTo=a1', RoleType.Customer)

    expect(await screen.findByText('1 ticket')).toBeInTheDocument()
    expect(screen.queryByRole('combobox', { name: 'Assigned to' })).not.toBeInTheDocument()
    expect(requests).toEqual(['?page=1&pageSize=20'])
  })
})

import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { describe, expect, it } from 'vitest'
import { TicketStatus } from '../api/enums'
import { renderWithQueryClient } from '../test/render'
import { API, server } from '../test/server'
import { mockTickets, ticket } from '../test/tickets'
import AssignedTicketsPage from './AssignedTicketsPage'
import MyTicketsPage from './MyTicketsPage'

function CurrentUrl() {
  const { pathname, search } = useLocation()
  return <output>{pathname + search}</output>
}

const currentUrl = () => screen.getByRole('status').textContent

function renderPage(path: string) {
  return renderWithQueryClient(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/my-tickets" element={<MyTicketsPage />} />
        <Route path="/assigned-tickets" element={<AssignedTicketsPage />} />
        <Route path="/projects/:projectId/tickets/:ticketId" element={<p>Ticket page</p>} />
      </Routes>
      <CurrentUrl />
    </MemoryRouter>,
  )
}

describe.each([
  {
    path: '/my-tickets',
    api: '/api/tickets/mine',
    heading: 'My tickets',
    columns: ['Title', 'Status', 'Priority', 'Project', 'Assigned to', 'Created'],
    person: 'Adam Agent',
    empty: "You haven't created any tickets yet.",
  },
  {
    path: '/assigned-tickets',
    api: '/api/tickets/assigned',
    heading: 'Assigned to me',
    columns: ['Title', 'Status', 'Priority', 'Project', 'Customer', 'Created'],
    person: 'Cara Customer',
    empty: 'No tickets are assigned to you.',
  },
])('$heading', ({ path, api, heading, columns, person, empty }) => {
  it('shows each ticket with its project, without the column that is always you', async () => {
    mockTickets(api, [
      ticket(1, { projectName: 'Website', assignedToName: 'Adam Agent' }),
      ticket(2, { projectName: 'Mobile app', assignedToName: 'Adam Agent' }),
    ])
    renderPage(path)

    expect(screen.getByRole('heading', { name: heading })).toBeInTheDocument()
    const row = (await screen.findByRole('link', { name: 'Ticket 2' })).closest('tr')!
    expect(within(row).getByText('Mobile app')).toBeInTheDocument()
    expect(within(row).getByText(person)).toBeInTheDocument()
    expect(screen.getAllByRole('columnheader').map((header) => header.textContent)).toEqual(columns)
  })

  it('opens the ticket in its own project', async () => {
    mockTickets(api, [ticket(12, { projectId: 9 })])
    renderPage(path)

    await userEvent.click(await screen.findByRole('link', { name: 'Ticket 12' }))

    expect(currentUrl()).toBe('/projects/9/tickets/12')
  })

  it('shows every status at first, then filters', async () => {
    const requests = mockTickets(api, [ticket(1), ticket(2, { status: TicketStatus.Closed })])
    renderPage(path)

    expect(await screen.findByText('2 tickets')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('combobox', { name: 'Status' }))
    await userEvent.click(screen.getByRole('option', { name: 'Open' }))

    expect(await screen.findByText('1 ticket')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Ticket 2' })).not.toBeInTheDocument()
    expect(currentUrl()).toBe(`${path}?status=0`)
    expect(requests).toEqual(['?page=1&pageSize=20', '?page=1&pageSize=20&status=0'])
  })

  it('ignores the queue filters, which have no control here', async () => {
    const requests = mockTickets(api, [ticket(1)])
    renderPage(`${path}?assignedTo=unassigned&status=notClosed`)

    expect(await screen.findByText('1 ticket')).toBeInTheDocument()
    expect(requests).toEqual(['?page=1&pageSize=20'])
    expect(screen.queryByRole('combobox', { name: 'Assigned to' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('combobox', { name: 'Status' }))
    expect(screen.queryByRole('option', { name: 'Not closed' })).not.toBeInTheDocument()
  })

  it('pages through the tickets', async () => {
    mockTickets(api, Array.from({ length: 25 }, (_, index) => ticket(index + 1)))
    renderPage(path)

    await userEvent.click(await screen.findByRole('link', { name: 'Go to page 2' }))

    expect(await screen.findByRole('link', { name: 'Ticket 25' })).toBeInTheDocument()
    expect(currentUrl()).toBe(`${path}?page=2`)
  })

  it('says when there are no tickets, or none match', async () => {
    mockTickets(api, [])
    renderPage(path)

    expect(await screen.findByText(empty)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('combobox', { name: 'Status' }))
    await userEvent.click(screen.getByRole('option', { name: 'Closed' }))
    expect(await screen.findByText('No tickets match these filters.')).toBeInTheDocument()
  })

  it('shows the error with a retry', async () => {
    server.use(http.get(`${API}${api}`, () => new HttpResponse(null, { status: 403 })))
    renderPage(path)

    expect(await screen.findByRole('alert')).toHaveTextContent("You don't have permission to do that.")
    mockTickets(api, [ticket(1)])
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('link', { name: 'Ticket 1' })).toBeInTheDocument()
  })
})

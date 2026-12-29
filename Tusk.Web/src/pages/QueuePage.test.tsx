import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { beforeEach, describe, expect, it } from 'vitest'
import { TicketPriority, TicketStatus } from '../api/enums'
import { renderWithQueryClient } from '../test/render'
import { API, server } from '../test/server'
import { mockAssignableUsers, mockTickets, ticket } from '../test/tickets'
import QueuePage from './QueuePage'

const mixed = [
  ticket(1, { projectName: 'Mobile app' }),
  ticket(2, { assignedToId: 'a1', assignedToName: 'Adam Agent' }),
  ticket(3, { status: TicketStatus.Closed }),
  ticket(4, { priority: TicketPriority.Critical }),
  ticket(5, { status: TicketStatus.InProgress }),
]

function CurrentUrl() {
  const { pathname, search } = useLocation()
  return <output>{pathname + search}</output>
}

const currentUrl = () => screen.getByRole('status').textContent
const headers = () => screen.getAllByRole('columnheader').map((header) => header.textContent)
const titles = () => screen.getAllByRole('link', { name: /^Ticket \d+$/ }).map((link) => link.textContent)

function renderPage(search = '') {
  return renderWithQueryClient(
    <MemoryRouter initialEntries={[`/queue${search}`]}>
      <Routes>
        <Route path="/queue" element={<QueuePage />} />
      </Routes>
      <CurrentUrl />
    </MemoryRouter>,
  )
}

async function choose(filter: string, option: string) {
  await userEvent.click(screen.getByRole('combobox', { name: filter }))
  await userEvent.click(screen.getByRole('option', { name: option }))
}

beforeEach(mockAssignableUsers)

describe('QueuePage', () => {
  it('starts with every unassigned ticket that is not closed', async () => {
    const requests = mockTickets('/api/tickets', mixed)
    renderPage()

    expect(await screen.findByText('3 tickets')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Queue' })).toBeInTheDocument()
    expect(titles()).toEqual(['Ticket 1', 'Ticket 4', 'Ticket 5'])
    expect(requests).toEqual(['?page=1&pageSize=20&excludeClosed=true&unassigned=true'])
    expect(currentUrl()).toBe('/queue')
    expect(screen.getByRole('combobox', { name: 'Status' })).toHaveTextContent('Not closed')
    expect(screen.getByRole('combobox', { name: 'Assigned to' })).toHaveTextContent('Unassigned')
    const row = screen.getByRole('link', { name: 'Ticket 1' }).closest('tr')!
    expect(within(row).getByText('Mobile app')).toBeInTheDocument()
    expect(within(row).getByText('Cara Customer')).toBeInTheDocument()
  })

  it('shows who has each ticket only when taken tickets are included', async () => {
    mockTickets('/api/tickets', mixed)
    renderPage()
    await screen.findByText('3 tickets')
    expect(headers()).not.toContain('Assigned to')

    await choose('Assigned to', 'All')

    expect(await screen.findByText('4 tickets')).toBeInTheDocument()
    expect(headers()).toContain('Assigned to')
    expect(screen.getByText('Adam Agent')).toBeInTheDocument()
  })

  it('can show every ticket, keeps that in the address, and goes back to the start', async () => {
    const requests = mockTickets('/api/tickets', mixed)
    renderPage()
    await screen.findByText('3 tickets')

    await choose('Status', 'All')
    await choose('Assigned to', 'All')

    expect(await screen.findByText('5 tickets')).toBeInTheDocument()
    expect(currentUrl()).toBe('/queue?status=all&assignedTo=all')
    expect(requests.at(-1)).toBe('?page=1&pageSize=20')

    await choose('Status', 'Not closed')
    await choose('Assigned to', 'Unassigned')

    expect(await screen.findByText('3 tickets')).toBeInTheDocument()
    expect(currentUrl()).toBe('/queue')
  })

  it('can show the tickets of one person', async () => {
    const requests = mockTickets('/api/tickets', mixed)
    renderPage()
    await screen.findByText('3 tickets')

    await choose('Assigned to', 'Adam Agent')

    expect(await screen.findByText('1 ticket')).toBeInTheDocument()
    expect(titles()).toEqual(['Ticket 2'])
    expect(headers()).toContain('Assigned to')
    expect(currentUrl()).toBe('/queue?assignedTo=a1')
    expect(requests.at(-1)).toBe('?page=1&pageSize=20&excludeClosed=true&assignedToId=a1')
  })

  it('still works when the address names someone who is gone', async () => {
    mockTickets('/api/tickets', mixed)
    renderPage('?assignedTo=gone')

    expect(await screen.findByText('No tickets match these filters.')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Assigned to' })).toHaveTextContent('Unknown person'))
  })

  it.each([
    ['?status=all&assignedTo=all', '5 tickets'],
    ['?status=0', '2 tickets'],
    ['?status=3', '1 ticket'],
    ['?priority=3', '1 ticket'],
    ['?status=abc&assignedTo=', '3 tickets'],
  ])('applies the address %s', async (search, count) => {
    mockTickets('/api/tickets', mixed)
    renderPage(search)

    expect(await screen.findByText(count)).toBeInTheDocument()
  })

  it('says when nothing is waiting, or when no ticket matches', async () => {
    mockTickets('/api/tickets', [])
    renderPage()

    expect(await screen.findByText('No tickets are waiting. Nice work!')).toBeInTheDocument()
    await choose('Priority', 'Low')
    expect(await screen.findByText('No tickets match these filters.')).toBeInTheDocument()
  })
})

describe('taking a ticket from the queue', () => {
  const take = (id: number) => screen.findByRole('button', { name: `Take Ticket ${id}` })

  it('takes the ticket and opens it', async () => {
    mockTickets('/api/tickets', mixed)
    const taken: string[] = []
    server.use(
      http.put(`${API}/api/projects/7/tickets/:id/take`, ({ params, request }) => {
        taken.push(params.id + new URL(request.url).search)
        return HttpResponse.json(ticket(4, { assignedToId: 'u1', status: TicketStatus.InProgress }))
      }),
    )
    renderPage()

    await userEvent.click(await take(4))

    await waitFor(() => expect(currentUrl()).toBe('/projects/7/tickets/4'))
    expect(taken).toEqual(['4'])
  })

  it('explains when a colleague was faster, stays in the queue and reloads it', async () => {
    const requests = mockTickets('/api/tickets', mixed)
    server.use(
      http.put(`${API}/api/projects/7/tickets/4/take`, () => HttpResponse.text('Adam Agent already has this ticket.', { status: 409 })),
    )
    renderPage()

    await userEvent.click(await take(4))

    expect(await screen.findByRole('alert')).toHaveTextContent('Adam Agent already has this ticket.')
    expect(currentUrl()).toBe('/queue')
    await waitFor(() => expect(requests).toHaveLength(2))
  })

  it('offers it only for tickets that are free and not closed', async () => {
    mockTickets('/api/tickets', mixed)
    renderPage('?status=all&assignedTo=all')

    await screen.findByText('5 tickets')
    expect(screen.getAllByRole('button', { name: /^Take/ }).map((button) => button.getAttribute('aria-label'))).toEqual([
      'Take Ticket 1',
      'Take Ticket 4',
      'Take Ticket 5',
    ])
  })
})

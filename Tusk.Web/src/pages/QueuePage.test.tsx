import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { describe, expect, it } from 'vitest'
import { TicketPriority, TicketStatus } from '../api/enums'
import { renderWithQueryClient } from '../test/render'
import { mockTickets, ticket } from '../test/tickets'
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
    expect(currentUrl()).toBe('/queue?status=all&unassigned=all')
    expect(requests.at(-1)).toBe('?page=1&pageSize=20')

    await choose('Status', 'Not closed')
    await choose('Assigned to', 'Unassigned')

    expect(await screen.findByText('3 tickets')).toBeInTheDocument()
    expect(currentUrl()).toBe('/queue')
  })

  it.each([
    ['?status=all&unassigned=all', '5 tickets'],
    ['?status=0', '2 tickets'],
    ['?status=3', '1 ticket'],
    ['?priority=3', '1 ticket'],
    ['?status=abc&unassigned=maybe', '3 tickets'],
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

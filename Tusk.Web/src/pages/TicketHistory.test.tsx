import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { beforeEach, describe, expect, it } from 'vitest'
import { currentUserQuery } from '../api/auth'
import { RoleType, TicketChangeType, TicketPriority } from '../api/enums'
import type { TicketChangeDto } from '../api/types'
import { typeText } from '../test/editor'
import { createTestQueryClient, renderWithQueryClient } from '../test/render'
import { API, server } from '../test/server'
import { ticket } from '../test/tickets'
import { currentUser } from '../test/users'
import { ticketChangeText } from '../ticketChangeText'
import TicketDetailPage from './TicketDetailPage'

const url = `${API}/api/projects/7/tickets/12`

const change = (type: TicketChangeType, overrides: Partial<TicketChangeDto> = {}): TicketChangeDto => ({
  id: 1,
  type,
  createdAt: '2026-03-16T12:00:00Z',
  userId: 'a1',
  userName: 'Adam Agent',
  from: null,
  fromName: null,
  to: null,
  toName: null,
  ...overrides,
})

function mockHistory(...changes: TicketChangeDto[]) {
  const store = { changes }
  server.use(http.get(`${url}/history`, () => HttpResponse.json(store.changes)))
  return store
}

function renderPage(role: RoleType = RoleType.Agent) {
  const client = createTestQueryClient()
  client.setQueryData(currentUserQuery.queryKey, currentUser({ role }))
  const router = createMemoryRouter(
    [{ path: '/projects/:projectId/tickets/:ticketId', element: <TicketDetailPage /> }],
    { initialEntries: ['/projects/7/tickets/12'] },
  )
  return renderWithQueryClient(<RouterProvider router={router} />, client)
}

const openHistory = async () => userEvent.click(await screen.findByRole('tab', { name: 'History' }))
const entries = async () =>
  within(await screen.findByRole('list', { name: 'History' }))
    .getAllByRole('listitem')
    .map((item) => item.querySelector('p')!.textContent)

beforeEach(() =>
  server.use(
    http.get(url, () => HttpResponse.json(ticket(12))),
    http.get(`${API}/api/tickets/12/comments`, () => HttpResponse.json([])),
  ),
)

describe('ticketChangeText', () => {
  const bob = { from: 'b1', fromName: 'Bob' }
  const cat = { to: 'c1', toName: 'Cat' }
  const self = { to: 'a1', toName: 'Adam Agent' }

  it.each([
    [change(TicketChangeType.Title, { from: 'Old', to: 'New' }), 'renamed this ticket: “Old” → “New”'],
    [change(TicketChangeType.Description), 'edited the description'],
    [change(TicketChangeType.Files), 'changed the attached files'],
    [change(TicketChangeType.Status, { from: '0', to: '1' }), 'changed the status: Open → In progress'],
    [change(TicketChangeType.Priority, { from: '0', to: '3' }), 'changed the priority: Low → Critical'],
    [change(TicketChangeType.Assignee, self), 'took this ticket'],
    [change(TicketChangeType.Assignee, { ...bob, ...self }), 'took this ticket over from Bob'],
    [change(TicketChangeType.Assignee, cat), 'assigned this ticket to Cat'],
    [change(TicketChangeType.Assignee, { from: 'a1', fromName: 'Adam Agent', ...cat }), 'assigned this ticket to Cat'],
    [change(TicketChangeType.Assignee, { ...bob, ...cat }), 'moved this ticket from Bob to Cat'],
    [change(TicketChangeType.Assignee, { from: 'a1', fromName: 'Adam Agent' }), 'released this ticket'],
    [change(TicketChangeType.Assignee, bob), 'returned this ticket from Bob to the queue'],
    [change(TicketChangeType.Closed, { to: '2' }), "closed this ticket: Won't fix"],
    [change(TicketChangeType.Closed), 'closed this ticket'],
    [change(TicketChangeType.Reopened), 'reopened this ticket'],
    [change(TicketChangeType.LabelAdded, { to: 'Bug' }), 'added the label “Bug”'],
    [change(TicketChangeType.LabelRemoved, { from: 'Bug' }), 'removed the label “Bug”'],
  ])('%#: %s', (entry, text) => {
    expect(ticketChangeText(entry)).toBe(text)
  })
})

describe('History tab', () => {
  it('lists the changes after the creation, in order', async () => {
    mockHistory(
      change(TicketChangeType.Assignee, { to: 'a1', toName: 'Adam Agent' }),
      change(TicketChangeType.Closed, { id: 2, userName: 'Bea Boss', to: '0' }),
    )
    renderPage()

    await openHistory()

    expect(await entries()).toEqual([
      'Cara Customer created this ticket',
      'Adam Agent took this ticket',
      'Bea Boss closed this ticket: Fixed',
    ])
    expect(screen.queryByRole('list', { name: 'Messages' })).not.toBeInTheDocument()
  })

  it('is not shown to customers', async () => {
    renderPage(RoleType.Customer)

    expect(await screen.findByText('No messages yet.')).toBeVisible()
    expect(screen.queryByRole('tab')).not.toBeInTheDocument()
  })

  it('shows your own change right away', async () => {
    const store = mockHistory()
    server.use(
      http.put(`${url}/priority`, () => {
        store.changes = [change(TicketChangeType.Priority, { from: '1', to: '2' })]
        return HttpResponse.json(ticket(12, { priority: TicketPriority.High }))
      }),
    )
    renderPage()
    await openHistory()
    expect(await entries()).toHaveLength(1)

    await userEvent.click(screen.getByRole('combobox', { name: 'Priority' }))
    await userEvent.click(await screen.findByRole('option', { name: 'High' }))

    await waitFor(async () => expect((await entries())[1]).toBe('Adam Agent changed the priority: Medium → High'))
  })

  it('keeps a half-written message while you look at the history', async () => {
    mockHistory()
    renderPage()
    const box = await screen.findByLabelText('Write a message')
    await typeText(box, 'Half done')

    await openHistory()
    await entries()
    expect(box).not.toBeVisible()
    await userEvent.click(screen.getByRole('tab', { name: 'Messages' }))

    expect(box).toBeVisible()
    expect(box).toHaveTextContent('Half done')
  })

  it('offers another try when loading fails', async () => {
    server.use(http.get(`${url}/history`, () => new HttpResponse(null, { status: 500 })))
    renderPage()
    await openHistory()

    const retry = await screen.findByRole('button', { name: /try again|retry/i })
    mockHistory()
    await userEvent.click(retry)

    expect(await entries()).toEqual(['Cara Customer created this ticket'])
  })
})

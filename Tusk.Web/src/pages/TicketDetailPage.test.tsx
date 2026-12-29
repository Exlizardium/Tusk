import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { currentUserQuery } from '../api/auth'
import { RoleType, TicketCloseReason, TicketPriority, TicketStatus } from '../api/enums'
import type { TicketDto } from '../api/types'
import { attachment, mockUploads } from '../test/attachments'
import { createTestQueryClient, renderWithQueryClient } from '../test/render'
import { API, server } from '../test/server'
import { ticket } from '../test/tickets'
import TicketDetailPage from './TicketDetailPage'

const url = `${API}/api/projects/7/tickets/12`

function mockTicket(overrides: Partial<TicketDto> = {}) {
  const store = { ticket: ticket(12, { title: 'Login is broken', description: 'It fails.', ...overrides }) }
  server.use(http.get(url, () => HttpResponse.json(store.ticket)))
  return store
}

function mockSave(store: { ticket: TicketDto }) {
  const bodies: unknown[] = []
  server.use(
    http.put(`${url}/content`, async ({ request }) => {
      const body = (await request.json()) as { title: string; description: string | null; version: number }
      bodies.push(body)
      if (body.version !== store.ticket.version) return HttpResponse.json(store.ticket, { status: 409 })
      store.ticket = { ...store.ticket, ...body, version: body.version + 1 }
      return HttpResponse.json(store.ticket)
    }),
  )
  return bodies
}

function renderPage({ role = RoleType.Agent as RoleType, userId = 'u1' } = {}) {
  const client = createTestQueryClient()
  client.setQueryData(currentUserQuery.queryKey, { id: userId, fullName: 'Ann Lee', email: 'ann@x.test', role })
  const router = createMemoryRouter(
    [{ path: '/projects/:projectId/tickets/:ticketId', element: <TicketDetailPage /> }],
    { initialEntries: ['/projects/7/tickets/12'] },
  )
  return renderWithQueryClient(<RouterProvider router={router} />, client)
}

beforeEach(() => server.use(http.get(`${API}/api/tickets/12/comments`, () => HttpResponse.json([]))))

const detail = (label: string) => screen.getByText(label, { selector: 'dt' }).nextElementSibling
const startEditing = async () => userEvent.click(await screen.findByRole('button', { name: 'Edit ticket' }))
const save = () => userEvent.click(screen.getByRole('button', { name: 'Save' }))

async function retype(label: string, text: string) {
  await userEvent.clear(screen.getByLabelText(label))
  await userEvent.type(screen.getByLabelText(label), text)
}

describe('TicketDetailPage', () => {
  it('shows the ticket and its details', async () => {
    mockTicket({
      description: 'Line one\nLine two',
      status: TicketStatus.InProgress,
      priority: TicketPriority.High,
      assignedToName: 'Adam Agent',
      updatedAt: '2026-03-16T12:00:00Z',
    })
    renderPage()

    expect(await screen.findByRole('heading', { name: 'Login is broken' })).toBeInTheDocument()
    expect(screen.getByText(/Line one/).innerHTML).toBe('Line one<br>Line two')
    expect(detail('Status')).toHaveTextContent('In progress')
    expect(detail('Priority')).toHaveTextContent('High')
    expect(detail('Customer')).toHaveTextContent('Cara Customer')
    expect(detail('Assigned to')).toHaveTextContent('Adam Agent')
    expect(detail('Created')).toHaveTextContent('2026')
    expect(detail('Updated')).toHaveTextContent('2026')
    expect(screen.getByRole('link', { name: 'Website' })).toHaveAttribute('href', '/projects/7/tickets')
    expect(screen.queryByText('Closed by')).not.toBeInTheDocument()
  })

  it('says what is missing', async () => {
    mockTicket({ description: null })
    renderPage()

    expect(await screen.findByText('No description.')).toBeInTheDocument()
    expect(detail('Assigned to')).toHaveTextContent('Unassigned')
    expect(screen.queryByText('Updated')).not.toBeInTheDocument()
  })

  it.each([
    [TicketCloseReason.WontFix, "Won't fix"],
    [null, 'Not given'],
  ])('shows who closed it, when and why (reason %s)', async (closeReason, label) => {
    mockTicket({
      status: TicketStatus.Closed,
      closedAt: '2026-03-17T12:00:00Z',
      closedById: 'a1',
      closedByName: 'Adam Agent',
      closeReason,
    })
    renderPage()

    await screen.findByRole('heading', { name: 'Login is broken' })
    expect(detail('Closed by')).toHaveTextContent('Adam Agent')
    expect(detail('Closed')).toHaveTextContent('2026')
    expect(detail('Reason')).toHaveTextContent(label)
  })

  it.each([
    [404, 'Ticket not found'],
    [400, 'Ticket not found'],
    [403, "You can't open this ticket"],
  ])('explains a %i', async (status, heading) => {
    server.use(http.get(url, () => new HttpResponse(null, { status })))
    renderPage()

    expect(await screen.findByRole('heading', { name: heading })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Go to projects' })).toHaveAttribute('href', '/projects')
  })

  it('offers a retry when loading fails', async () => {
    server.use(http.get(url, () => new HttpResponse(null, { status: 500 })))
    renderPage()

    await screen.findByRole('alert')
    mockTicket()
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('heading', { name: 'Login is broken' })).toBeInTheDocument()
  })
})

describe('editing a ticket', () => {
  it('cancels without asking when nothing changed', async () => {
    mockTicket()
    renderPage()

    await startEditing()
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(screen.getByRole('heading', { name: 'Login is broken' })).toBeInTheDocument()
  })

  it.each([
    [RoleType.Customer, 'c1', 1],
    [RoleType.Customer, 'c2', 0],
    [RoleType.Agent, 'u1', 1],
    [RoleType.Admin, 'u1', 1],
  ])('role %i as user %s sees %i edit buttons', async (role, userId, count) => {
    mockTicket()
    renderPage({ role, userId })

    await screen.findByRole('heading', { name: 'Login is broken' })
    expect(screen.queryAllByRole('button', { name: 'Edit ticket' })).toHaveLength(count)
  })

  it('saves the title and description and shows the result', async () => {
    const bodies = mockSave(mockTicket())
    renderPage()

    await startEditing()
    expect(screen.getByLabelText('Title')).toHaveValue('Login is broken')
    expect(screen.getByLabelText('Description')).toHaveTextContent('It fails.')
    expect(screen.queryByRole('combobox', { name: 'Priority' })).not.toBeInTheDocument()
    await retype('Title', 'Login is slow')
    await userEvent.clear(screen.getByLabelText('Description'))
    await save()

    expect(await screen.findByRole('heading', { name: 'Login is slow' })).toBeInTheDocument()
    expect(screen.getByText('No description.')).toBeInTheDocument()
    expect(bodies).toEqual([{ title: 'Login is slow', description: null, version: 1, attachmentIds: [] }])
  })

  it('adds and removes files, and deletes saved ones only when you save', async () => {
    const bodies = mockSave(mockTicket({ attachments: [attachment('old'), attachment('kept')] }))
    const calls = mockUploads(attachment('new'))
    renderPage()

    expect(await screen.findByRole('link', { name: /old.txt/ })).toBeInTheDocument()
    await startEditing()
    await userEvent.click(screen.getByRole('button', { name: 'Remove old.txt' }))
    const [ticketFiles] = screen.getAllByLabelText('Choose files')
    await userEvent.upload(ticketFiles, new File(['x'], 'new.txt'))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled())
    await save()

    await screen.findByRole('button', { name: 'Edit ticket' })
    expect(bodies).toEqual([
      { title: 'Login is broken', description: 'It fails.', version: 1, attachmentIds: ['kept', 'new'] },
    ])
    expect(calls.deleted).toEqual([])
  })

  it('asks before throwing changes away on cancel', async () => {
    const bodies = mockSave(mockTicket())
    renderPage()

    await startEditing()
    await retype('Title', 'Oops')
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Keep editing' }))
    expect(screen.getByLabelText('Title')).toHaveValue('Oops')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Discard' }))
    expect(await screen.findByRole('heading', { name: 'Login is broken' })).toBeInTheDocument()
    await startEditing()
    expect(screen.getByLabelText('Title')).toHaveValue('Login is broken')
    expect(bodies).toEqual([])
  })

  it('sends nothing when nothing changed', async () => {
    const bodies = mockSave(mockTicket())
    renderPage()

    await startEditing()
    await save()

    expect(await screen.findByRole('button', { name: 'Edit ticket' })).toBeInTheDocument()
    expect(bodies).toEqual([])
  })

  it("never saves over someone else's change, even after a background refresh", async () => {
    const store = mockTicket()
    const bodies = mockSave(store)
    const { client } = renderPage()

    await startEditing()
    await retype('Title', 'My title')
    store.ticket = { ...store.ticket, title: 'Their title', version: 2 }
    await client.invalidateQueries({ queryKey: ['tickets'] })
    await save()

    expect(await screen.findByRole('alert')).toHaveTextContent('Someone else changed this ticket')
    expect(screen.getByLabelText('Title')).toHaveValue('My title')
    await save()
    await waitFor(() => expect(bodies).toHaveLength(2))
    expect(bodies).toEqual(Array(2).fill({ title: 'My title', description: 'It fails.', version: 1, attachmentIds: [] }))
    expect(store.ticket.title).toBe('Their title')
  })

  it('shows the latest version after cancelling a conflict', async () => {
    const store = mockTicket()
    mockSave(store)
    renderPage()

    await startEditing()
    await retype('Title', 'My title')
    store.ticket = { ...store.ticket, title: 'Their title', version: 2 }
    await save()
    await screen.findByRole('alert')
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Discard' }))

    expect(await screen.findByRole('heading', { name: 'Their title' })).toBeInTheDocument()
  })
})

describe('details panel', () => {
  afterEach(() => localStorage.clear())

  const edge = () => screen.getByRole('separator', { name: 'Resize details' })
  const width = () => Number(edge().getAttribute('aria-valuenow'))
  const arrow = (action: 'Hide' | 'Show') => screen.getByRole('button', { name: `${action} details` })

  function drag(target: Element, from: number, to: number) {
    fireEvent.pointerDown(target, { button: 0, clientX: from })
    fireEvent.pointerMove(window, { clientX: to })
    fireEvent.pointerUp(window, { clientX: to })
    fireEvent.click(target)
  }

  async function openTicket() {
    mockTicket()
    const view = renderPage()
    await screen.findByRole('heading', { name: 'Login is broken' })
    return view
  }

  it('hides and shows with the arrow, and stays hidden on the next visit', async () => {
    const { unmount } = await openTicket()
    expect(screen.getByText('Cara Customer')).toBeInTheDocument()

    await userEvent.click(arrow('Hide'))
    expect(screen.getByText('Cara Customer').closest('[data-hidden]')).toHaveAttribute('data-hidden', 'true')
    unmount()

    await openTicket()
    await userEvent.click(arrow('Show'))
    expect(screen.getByText('Cara Customer').closest('[data-hidden]')).toHaveAttribute('data-hidden', 'false')
  })

  it('resizes by dragging the edge, and keeps the width on the next visit', async () => {
    const { unmount } = await openTicket()
    expect(width()).toBe(280)

    drag(edge(), 700, 600)
    expect(width()).toBe(380)
    fireEvent.pointerMove(window, { clientX: 500 })
    expect(width()).toBe(380)
    unmount()

    await openTicket()
    expect(width()).toBe(380)
  })

  it('resizes instead of hiding when the arrow itself is dragged', async () => {
    await openTicket()

    drag(arrow('Hide'), 700, 650)

    expect(width()).toBe(330)
    expect(arrow('Hide')).toBeInTheDocument()
  })

  it.each([
    [5000, 200],
    [-5000, 500],
  ])('stops at a sensible width when dragged to %i', async (to, expected) => {
    await openTicket()

    drag(edge(), 700, to)

    expect(width()).toBe(expected)
  })

  it('resizes with the arrow keys', async () => {
    await openTicket()

    edge().focus()
    await userEvent.keyboard('{ArrowLeft}{ArrowLeft}{ArrowRight}')

    expect(width()).toBe(300)
  })

  it('ignores a damaged saved setting', async () => {
    localStorage.setItem('tusk.detailsPanel', '{"width":"wide"')
    await openTicket()

    expect(width()).toBe(280)
  })
})

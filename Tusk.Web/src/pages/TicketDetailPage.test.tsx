import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { currentUserQuery } from '../api/auth'
import { RoleType, TicketCloseReason, TicketPriority, TicketStatus } from '../api/enums'
import { projectTicketsQuery } from '../api/tickets'
import type { TicketDto } from '../api/types'
import { attachment, mockUploads } from '../test/attachments'
import { typeText } from '../test/editor'
import { createTestQueryClient, renderWithQueryClient } from '../test/render'
import { API, server } from '../test/server'
import { mockAssignableUsers, ticket } from '../test/tickets'
import { currentUser } from '../test/users'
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
  client.setQueryData(currentUserQuery.queryKey, currentUser({ id: userId, role }))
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

  it('saves the edit when only the status, priority or assignee changed meanwhile', async () => {
    const store = mockTicket()
    const bodies = mockSave(store)
    renderPage()

    await startEditing()
    await retype('Title', 'Login fails')
    store.ticket = { ...store.ticket, version: 2, assignedToId: 'a1', status: TicketStatus.InProgress }
    await save()

    expect(await screen.findByRole('heading', { name: 'Login fails' })).toBeInTheDocument()
    expect(bodies).toMatchObject([{ version: 1 }, { version: 2, title: 'Login fails' }])
    expect(detail('Status')).toHaveTextContent('In progress')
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
})

describe('edit conflicts', () => {
  const theirs = (label: string) => screen.queryByRole('group', { name: label })
  const press = (name: string) => userEvent.click(screen.getByRole('button', { name }))

  async function editTitleWhile(changes: Partial<TicketDto>, before: Partial<TicketDto> = {}) {
    const store = mockTicket(before)
    const bodies = mockSave(store)
    const { client } = renderPage()
    await startEditing()
    await retype('Title', 'My title')
    store.ticket = { ...store.ticket, version: 2, ...changes }
    return { store, bodies, client }
  }

  it("never saves over someone else's change without asking, even after a background refresh", async () => {
    const { store, bodies, client } = await editTitleWhile({ title: 'Their title' })
    await client.invalidateQueries({ queryKey: ['tickets'] })
    await save()

    expect(await screen.findByRole('alert')).toHaveTextContent('Someone else changed this too')
    expect(theirs('Their title')).toHaveTextContent('Their title')
    expect(theirs('Their description')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Title')).toHaveValue('My title')
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument()
    expect(bodies).toHaveLength(1)
    expect(store.ticket.title).toBe('Their title')
  })

  it('combines changes to different fields without asking', async () => {
    const { bodies } = await editTitleWhile({ description: 'Their **text**' })
    await save()

    expect(await screen.findByRole('heading', { name: 'My title' })).toBeInTheDocument()
    expect(bodies.at(-1)).toEqual({ title: 'My title', description: 'Their **text**', version: 2, attachmentIds: [] })
  })

  it('keeps mine, including what I typed after the warning', async () => {
    const { bodies } = await editTitleWhile({ title: 'Their title' })
    await save()
    await screen.findByRole('alert')
    await retype('Title', 'My better title')
    await press('Keep mine')

    expect(await screen.findByRole('heading', { name: 'My better title' })).toBeInTheDocument()
    expect(bodies.at(-1)).toMatchObject({ title: 'My better title', version: 2 })
  })

  it('uses theirs, and sends nothing when that leaves no change', async () => {
    const { bodies } = await editTitleWhile({ title: 'Their title' })
    await save()
    await screen.findByRole('alert')
    await press('Use theirs')

    expect(await screen.findByRole('heading', { name: 'Their title' })).toBeInTheDocument()
    expect(bodies).toHaveLength(1)
  })

  it('uses theirs only where we disagree, and still saves my other changes', async () => {
    const { bodies } = await editTitleWhile({ title: 'Their title' }, { attachments: [attachment('old')] })
    await press('Remove old.txt')
    await save()
    await screen.findByRole('alert')
    await press('Use theirs')

    await screen.findByRole('button', { name: 'Edit ticket' })
    expect(bodies.at(-1)).toMatchObject({ title: 'Their title', attachmentIds: [], version: 2 })
  })

  it('shows a removed description, and can accept that', async () => {
    const store = mockTicket()
    mockSave(store)
    renderPage()
    await startEditing()
    typeText(screen.getByLabelText('Description'), ' Always.')
    store.ticket = { ...store.ticket, description: null, version: 2 }
    await save()

    expect(await screen.findByText('They removed the description.')).toBeInTheDocument()
    await press('Use theirs')
    expect(await screen.findByText('No description.')).toBeInTheDocument()
  })

  it('asks again when they change it once more', async () => {
    const { store, bodies } = await editTitleWhile({ title: 'Their title' })
    await save()
    await screen.findByRole('alert')
    store.ticket = { ...store.ticket, title: 'Their second title', version: 3 }
    await press('Keep mine')

    await waitFor(() => expect(theirs('Their title')).toHaveTextContent('Their second title'))
    expect(store.ticket.title).toBe('Their second title')
    await press('Keep mine')
    expect(await screen.findByRole('heading', { name: 'My title' })).toBeInTheDocument()
    expect(bodies.at(-1)).toMatchObject({ version: 3 })
  })

  it("loads their version when the refusal doesn't include it", async () => {
    const { store } = await editTitleWhile({ title: 'Their title' })
    server.use(
      http.put(`${url}/content`, () => HttpResponse.json({ status: 409, title: 'Changed by someone else.' }, { status: 409 })),
    )
    await save()

    expect(await screen.findByRole('alert')).toHaveTextContent('Someone else changed this too')
    expect(theirs('Their title')).toHaveTextContent(store.ticket.title)
  })

  it('shows the latest version after cancelling', async () => {
    await editTitleWhile({ title: 'Their title' })
    await save()
    await screen.findByRole('alert')
    await press('Cancel')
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

describe('closing and reopening', () => {
  const closed = {
    status: TicketStatus.Closed,
    closedAt: '2026-03-17T12:00:00Z',
    closedById: 'u1',
    closedByName: 'Ann Lee',
    closeReason: TicketCloseReason.Duplicate,
  }
  const open = { status: TicketStatus.Open, closedAt: null, closedById: null, closedByName: null, closeReason: null }

  function mockAction(action: 'close' | 'reopen', store: { ticket: TicketDto }, refusal?: Response) {
    const bodies: string[] = []
    server.use(
      http.put(`${url}/${action}`, async ({ request }) => {
        bodies.push(await request.text())
        store.ticket = { ...store.ticket, ...(action === 'close' ? closed : open), version: store.ticket.version + 1 }
        return refusal ?? HttpResponse.json(store.ticket)
      }),
    )
    return bodies
  }

  const closeButton = () => screen.findByRole('button', { name: 'Close ticket' })
  const reopenButton = () => screen.findByRole('button', { name: 'Reopen ticket' })
  const dialog = async () => within(await screen.findByRole('dialog', { name: 'Close this ticket?' }))
  const conflict = (message: string) =>
    new HttpResponse(message, { status: 409, headers: { 'Content-Type': 'text/plain' } })

  it('asks for a reason, with none chosen, then closes the ticket', async () => {
    const bodies = mockAction('close', mockTicket())
    const { client } = renderPage()
    const list = projectTicketsQuery('7', { page: 1 })
    client.setQueryData(list.queryKey, { items: [], page: 1, pageSize: 20, totalCount: 0, totalPages: 0 })

    await userEvent.click(await closeButton())
    const window = await dialog()
    const radios = window.getAllByRole('radio')
    expect(radios.map((radio) => radio.closest('label')?.textContent)).toEqual([
      'Fixed',
      'Duplicate',
      "Won't fix",
      'Cannot reproduce',
      'No response',
    ])
    radios.forEach((radio) => expect(radio).not.toBeChecked())
    expect(window.getByRole('button', { name: 'Close ticket' })).toBeDisabled()

    await userEvent.click(window.getByRole('radio', { name: 'Duplicate' }))
    await userEvent.click(window.getByRole('button', { name: 'Close ticket' }))

    expect(await reopenButton()).toBeInTheDocument()
    expect(detail('Status')).toHaveTextContent('Closed')
    expect(detail('Reason')).toHaveTextContent('Duplicate')
    expect(bodies.map((body) => JSON.parse(body))).toEqual([{ reason: TicketCloseReason.Duplicate }])
    expect(client.getQueryState(list.queryKey)?.isInvalidated).toBe(true)
  })

  it('changes nothing on cancel, and forgets the chosen reason', async () => {
    const bodies = mockAction('close', mockTicket())
    renderPage()

    await userEvent.click(await closeButton())
    await userEvent.click((await dialog()).getByRole('radio', { name: 'Fixed' }))
    await userEvent.click((await dialog()).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

    await userEvent.click(await closeButton())
    expect((await dialog()).getByRole('radio', { name: 'Fixed' })).not.toBeChecked()
    expect(bodies).toEqual([])
  })

  it('reopens right away', async () => {
    const bodies = mockAction('reopen', mockTicket(closed))
    renderPage()

    await userEvent.click(await reopenButton())

    expect(await closeButton()).toBeInTheDocument()
    expect(detail('Status')).toHaveTextContent('Open')
    expect(screen.queryByText('Closed by')).not.toBeInTheDocument()
    expect(bodies).toHaveLength(1)
  })

  it('explains when someone else closed it first, and shows the latest version', async () => {
    mockAction('close', mockTicket(), conflict('This ticket is already closed.'))
    renderPage()

    await userEvent.click(await closeButton())
    await userEvent.click((await dialog()).getByRole('radio', { name: 'Fixed' }))
    await userEvent.click((await dialog()).getByRole('button', { name: 'Close ticket' }))

    expect(await (await dialog()).findByRole('alert')).toHaveTextContent('This ticket is already closed.')
    await userEvent.click((await dialog()).getByRole('button', { name: 'Cancel' }))
    expect(await reopenButton()).toBeInTheDocument()
    expect(detail('Reason')).toHaveTextContent('Duplicate')
  })

  it('explains when reopening fails', async () => {
    mockAction('reopen', mockTicket(closed), conflict("This ticket isn't closed."))
    renderPage()

    await userEvent.click(await reopenButton())

    expect(await screen.findByRole('alert')).toHaveTextContent("This ticket isn't closed.")
    expect(await closeButton()).toBeInTheDocument()
  })

  it.each([
    ['the reporting customer', { role: RoleType.Customer, userId: 'c1' }, true],
    ['an admin', { role: RoleType.Admin, userId: 'x' }, true],
    ['another customer', { role: RoleType.Customer, userId: 'c2' }, false],
  ])('offers it to %s: %s', async (_, user, allowed) => {
    mockTicket()
    renderPage(user)

    await screen.findByRole('heading', { name: 'Login is broken' })
    expect(screen.queryAllByRole('button', { name: 'Close ticket' })).toHaveLength(allowed ? 1 : 0)
  })

  it('hides it while the ticket is being edited, since it would block the save', async () => {
    mockTicket()
    renderPage()

    await startEditing()

    expect(screen.queryByRole('button', { name: 'Close ticket' })).not.toBeInTheDocument()
  })
})

describe('staff actions in the details panel', () => {
  const held = { assignedToId: 'a1', assignedToName: 'Adam Agent' }
  const button = (name: string) => screen.queryByRole('button', { name })

  function mockAction(action: string, store: { ticket: TicketDto }, changes: Partial<TicketDto>, refusal?: string) {
    const requests: { search: string; body: unknown }[] = []
    server.use(
      http.put(`${url}/${action}`, async ({ request }) => {
        const text = await request.text()
        requests.push({ search: new URL(request.url).search, body: text && JSON.parse(text) })
        store.ticket = { ...store.ticket, ...changes, version: store.ticket.version + 1 }
        return refusal ? HttpResponse.text(refusal, { status: 409 }) : HttpResponse.json(store.ticket)
      }),
    )
    return requests
  }

  it.each([
    ['Status', 'status', 'In progress', { status: TicketStatus.InProgress }],
    ['Priority', 'priority', 'Critical', { priority: TicketPriority.Critical }],
  ])('saves %s as soon as it is picked', async (label, action, option, changes) => {
    const requests = mockAction(action, mockTicket(), changes)
    renderPage()

    await userEvent.click(await screen.findByRole('combobox', { name: label }))
    await userEvent.click(screen.getByRole('option', { name: option }))

    await waitFor(() => expect(requests).toEqual([{ search: '', body: changes }]))
    await waitFor(() => expect(screen.getByRole('combobox', { name: label })).not.toHaveAttribute('aria-disabled', 'true'))
    expect(detail(label)).toHaveTextContent(option)
  })

  it('leaves closing to its own button', async () => {
    mockTicket()
    renderPage()

    await userEvent.click(await screen.findByRole('combobox', { name: 'Status' }))

    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(['Open', 'In progress'])
  })

  it('explains a refused change and shows the latest version', async () => {
    mockAction('status', mockTicket(), { status: TicketStatus.Closed }, 'Reopen the ticket before changing its status.')
    renderPage()

    await userEvent.click(await screen.findByRole('combobox', { name: 'Status' }))
    await userEvent.click(screen.getByRole('option', { name: 'In progress' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Reopen the ticket before changing its status.')
    await waitFor(() => expect(detail('Status')).toHaveTextContent('Closed'))
  })

  it('takes a free ticket', async () => {
    const changes = { assignedToId: 'u1', assignedToName: 'Ann Lee', status: TicketStatus.InProgress }
    const requests = mockAction('take', mockTicket(), changes)
    renderPage()

    await userEvent.click(await screen.findByRole('button', { name: 'Take' }))

    expect(await screen.findByRole('button', { name: 'Release' })).toBeInTheDocument()
    expect(detail('Assigned to')).toHaveTextContent('Ann Lee')
    expect(detail('Status')).toHaveTextContent('In progress')
    expect(requests).toEqual([{ search: '', body: '' }])
  })

  it('gives your own ticket back', async () => {
    const store = mockTicket({ assignedToId: 'u1', assignedToName: 'Ann Lee' })
    mockAction('unassign', store, { assignedToId: null, assignedToName: null })
    renderPage()

    await userEvent.click(await screen.findByRole('button', { name: 'Release' }))

    expect(await screen.findByRole('button', { name: 'Take' })).toBeInTheDocument()
  })

  it('lets an admin take over, after asking', async () => {
    const requests = mockAction('take', mockTicket(held), { assignedToId: 'u1', assignedToName: 'Ann Lee' })
    renderPage({ role: RoleType.Admin })

    await userEvent.click(await screen.findByRole('button', { name: 'Take over' }))
    const dialog = within(await screen.findByRole('dialog', { name: 'Take over this ticket?' }))
    expect(dialog.getByText(/Adam Agent is working on it now/)).toBeInTheDocument()
    expect(requests).toEqual([])
    await userEvent.click(dialog.getByRole('button', { name: 'Take over' }))

    expect(await screen.findByRole('button', { name: 'Release' })).toBeInTheDocument()
    expect(requests).toEqual([{ search: '?takeOver=true', body: '' }])
  })

  it('lets an admin release a colleague, after asking', async () => {
    const requests = mockAction('unassign', mockTicket(held), { assignedToId: null, assignedToName: null })
    renderPage({ role: RoleType.Admin })

    await userEvent.click(await screen.findByRole('button', { name: 'Release' }))
    const dialog = within(await screen.findByRole('dialog', { name: 'Release this ticket?' }))
    expect(requests).toEqual([])
    await userEvent.click(dialog.getByRole('button', { name: 'Release' }))

    expect(await screen.findByRole('button', { name: 'Take' })).toBeInTheDocument()
    expect(requests).toHaveLength(1)
  })

  it('explains when an admin took the ticket over in the meantime', async () => {
    const store = mockTicket({ assignedToId: 'u1', assignedToName: 'Ann Lee' })
    mockAction('unassign', store, held, 'Adam Agent has this ticket.')
    renderPage()

    await userEvent.click(await screen.findByRole('button', { name: 'Release' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Adam Agent has this ticket.')
    await waitFor(() => expect(button('Release')).not.toBeInTheDocument())
    expect(detail('Assigned to')).toHaveTextContent('Adam Agent')
  })

  it.each([
    ['free', {}],
    ['closed', { assignedToId: 'u1', assignedToName: 'Ann Lee', status: TicketStatus.Closed }],
  ])("doesn't offer to release a %s ticket", async (_, overrides) => {
    mockTicket(overrides)
    renderPage()

    await screen.findByRole('heading', { name: 'Login is broken' })
    expect(button('Release')).not.toBeInTheDocument()
  })

  const pickPerson = async (name: RegExp) => {
    await userEvent.click(await screen.findByRole('button', { name: 'Assign' }))
    const dialog = within(await screen.findByRole('dialog', { name: 'Assign this ticket' }))
    await userEvent.type(dialog.getByRole('combobox', { name: 'Name or email' }), 'b')
    await userEvent.click(await screen.findByRole('option', { name }))
    await userEvent.click(dialog.getByRole('button', { name: 'Assign' }))
    return dialog
  }

  it.each([
    ['a free ticket', {}, RoleType.Agent, ['Adam Agent', 'Bea Boss']],
    ['your own ticket', { assignedToId: 'u1', assignedToName: 'Ann Lee' }, RoleType.Agent, ['Adam Agent', 'Bea Boss']],
    ["a colleague's ticket as admin", held, RoleType.Admin, ['Bea Boss']],
  ])('assigns %s to a colleague', async (_, overrides, role, names) => {
    mockAssignableUsers()
    const store = mockTicket(overrides)
    const requests = mockAction('assign', store, { assignedToId: 'b1', assignedToName: 'Bea Boss', status: TicketStatus.InProgress })
    renderPage({ role })

    await userEvent.click(await screen.findByRole('button', { name: 'Assign' }))
    const dialog = within(await screen.findByRole('dialog', { name: 'Assign this ticket' }))
    expect(dialog.getByRole('button', { name: 'Assign' })).toBeDisabled()
    await userEvent.click(dialog.getByRole('combobox', { name: 'Name or email' }))
    await screen.findByRole('option', { name: /Bea Boss/ })
    expect(screen.getAllByRole('option').map((option) => option.querySelector('span')?.textContent)).toEqual(names)
    await userEvent.click(screen.getByRole('option', { name: /Bea Boss/ }))
    await userEvent.click(dialog.getByRole('button', { name: 'Assign' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(detail('Assigned to')).toHaveTextContent('Bea Boss')
    expect(detail('Status')).toHaveTextContent('In progress')
    expect(requests).toEqual([{ search: '', body: { assignedToId: 'b1' } }])
  })

  it('explains when a colleague took the ticket before it was assigned', async () => {
    mockAssignableUsers()
    mockAction('assign', mockTicket(), held, 'Adam Agent has this ticket.')
    renderPage()

    const dialog = await pickPerson(/bea@x.test/)

    expect(await dialog.findByRole('alert')).toHaveTextContent('Adam Agent has this ticket.')
    await waitFor(() => expect(detail('Assigned to')).toHaveTextContent('Adam Agent'))
    expect(dialog.getByRole('alert')).toBeInTheDocument()
  })

  it("doesn't let an agent touch a colleague's assignment", async () => {
    mockTicket(held)
    renderPage()

    await screen.findByRole('heading', { name: 'Login is broken' })
    for (const name of ['Take', 'Take over', 'Release', 'Assign']) expect(button(name)).not.toBeInTheDocument()
  })

  it.each([
    ['a customer', { role: RoleType.Customer, userId: 'c1' }, {}, []],
    ['staff on a closed ticket', {}, { status: TicketStatus.Closed }, ['Priority']],
  ])('is read-only for %s', async (_, user, overrides, editable) => {
    mockTicket(overrides)
    renderPage(user)

    await screen.findByRole('heading', { name: 'Login is broken' })
    expect(['Status', 'Priority'].filter((name) => screen.queryByRole('combobox', { name }))).toEqual(editable)
    expect(button('Take')).not.toBeInTheDocument()
  })

  it('is read-only while the ticket is being edited, since it would block the save', async () => {
    mockTicket()
    renderPage()

    await startEditing()

    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
    expect(button('Take')).not.toBeInTheDocument()
  })
})

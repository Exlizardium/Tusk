import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { describe, expect, it } from 'vitest'
import { currentUserQuery } from '../api/auth'
import { RoleType } from '../api/enums'
import type { CommentDto } from '../api/types'
import { attachment, mockUploads } from '../test/attachments'
import { moveCaretToEnd, pressEnter, selectAll, typeText } from '../test/editor'
import { createTestQueryClient, renderWithQueryClient } from '../test/render'
import { API, server } from '../test/server'
import { ticket } from '../test/tickets'
import { currentUser } from '../test/users'
import TicketDetailPage from './TicketDetailPage'

const url = `${API}/api/tickets/12/comments`

const comment = (id: number, overrides: Partial<CommentDto> = {}): CommentDto => ({
  id,
  ticketId: 12,
  userId: 'c1',
  userName: 'Cara Customer',
  message: `Message ${id}`,
  createdAt: '2026-03-15T12:00:00Z',
  updatedAt: null,
  attachments: [],
  ...overrides,
})

const mine = (id: number, overrides: Partial<CommentDto> = {}) =>
  comment(id, { userId: 'u1', userName: 'Ann Lee', ...overrides })

function mockMessages(...comments: CommentDto[]) {
  const store = { comments, sent: [] as unknown[], deleted: [] as number[] }
  server.use(
    http.get(`${API}/api/projects/7/tickets/12`, () => HttpResponse.json(ticket(12, { title: 'Login is broken' }))),
    http.get(url, () => HttpResponse.json(store.comments)),
    http.post(url, async ({ request }) => {
      const body = (await request.json()) as { message: string }
      store.sent.push(body)
      const created = mine(100 + store.sent.length, body)
      store.comments = [...store.comments, created]
      return HttpResponse.json(created, { status: 201 })
    }),
    http.put(`${url}/:id`, async ({ request, params }) => {
      const body = (await request.json()) as { message: string }
      store.sent.push(body)
      store.comments = store.comments.map((c) =>
        c.id === Number(params.id) ? { ...c, ...body, updatedAt: '2026-03-16T12:00:00Z' } : c,
      )
      return HttpResponse.json(store.comments.find((c) => c.id === Number(params.id)))
    }),
    http.delete(`${url}/:id`, ({ params }) => {
      store.deleted.push(Number(params.id))
      store.comments = store.comments.filter((c) => c.id !== Number(params.id))
      return new HttpResponse(null, { status: 204 })
    }),
  )
  return store
}

function renderPage(role: RoleType = RoleType.Agent) {
  const client = createTestQueryClient()
  client.setQueryData(currentUserQuery.queryKey, currentUser({ role }))
  const router = createMemoryRouter(
    [
      { path: '/projects/:projectId/tickets', element: <p>Ticket list</p> },
      { path: '/projects/:projectId/tickets/:ticketId', element: <TicketDetailPage /> },
    ],
    { initialEntries: ['/projects/7/tickets', '/projects/7/tickets/12'] },
  )
  return { router, ...renderWithQueryClient(<RouterProvider router={router} />, client) }
}

const bubble = async (text: string) => (await screen.findByText(text)).closest('li')!
const box = () => screen.findByLabelText('Write a message')
const buttonIn = (item: HTMLElement, name: string) => within(item).queryByRole('button', { name })

describe('reading messages', () => {
  it('puts your messages on one side and the others on the other, in order', async () => {
    mockMessages(comment(1), mine(2), comment(3, { userId: 'a9', userName: 'Adam Agent' }))
    renderPage()

    expect(await bubble('Message 1')).toHaveAttribute('data-mine', 'false')
    expect(await bubble('Message 2')).toHaveAttribute('data-mine', 'true')
    expect(await bubble('Message 3')).toHaveAttribute('data-mine', 'false')
    expect(within(await bubble('Message 3')).getByText('Adam Agent')).toBeInTheDocument()
    expect(within(screen.getByRole('list', { name: 'Messages' })).getAllByText(/^Message/).map((e) => e.textContent)).toEqual([
      'Message 1',
      'Message 2',
      'Message 3',
    ])
  })

  it('marks edited messages only', async () => {
    mockMessages(comment(1), comment(2, { updatedAt: '2026-03-16T12:00:00Z' }))
    renderPage()

    expect(within(await bubble('Message 1')).queryByText(/edited/)).not.toBeInTheDocument()
    expect(within(await bubble('Message 2')).getByText(/edited/)).toBeInTheDocument()
  })

  it('says when there are none', async () => {
    mockMessages()
    renderPage()

    expect(await screen.findByText('No messages yet.')).toBeInTheDocument()
  })

  it('offers a retry when loading fails', async () => {
    const store = mockMessages(comment(1))
    server.use(http.get(url, () => new HttpResponse(null, { status: 500 })))
    renderPage()

    await screen.findByRole('alert')
    server.use(http.get(url, () => HttpResponse.json(store.comments)))
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await bubble('Message 1')).toBeInTheDocument()
  })
})

describe('writing messages', () => {
  it.each(['Enter', 'the button'])('sends with %s and empties the box', async (way) => {
    const store = mockMessages()
    renderPage()

    typeText(await box(), '  Line one')
    pressEnter(await box(), { shiftKey: true })
    typeText(await box(), 'Line two')
    expect(store.sent).toEqual([])
    if (way === 'Enter') pressEnter(await box())
    else await userEvent.click(screen.getByRole('button', { name: 'Send' }))

    await waitFor(async () => expect(await box()).toHaveTextContent(/^$/))
    expect(store.sent).toEqual([{ message: 'Line one\n\nLine two', attachmentIds: [] }])
    expect((await screen.findByText(/Line one/)).closest('li')).toHaveAttribute('data-mine', 'true')
  })

  it('does not send a blank message', async () => {
    const store = mockMessages()
    renderPage()

    typeText(await box(), '   ')
    pressEnter(await box())

    expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled()
    expect(store.sent).toEqual([])
  })

  it('keeps the text and explains when sending fails', async () => {
    mockMessages()
    server.use(http.post(url, () => HttpResponse.error()))
    renderPage()

    typeText(await box(), 'Hello')
    pressEnter(await box())

    expect(await screen.findByText(/Can't reach the server/)).toBeInTheDocument()
    expect(await box()).toHaveTextContent('Hello')
  })
})

describe('formatting messages', () => {
  it('shows formatting, and leaves everything else as plain text', async () => {
    mockMessages(
      comment(1, {
        message: '**bold** *italic* ~~old~~ `code` [docs](https://example.com)\n\n1. one\n2. two\n\n# <b>plain</b>',
      }),
    )
    renderPage()

    const message = (await screen.findByText('bold')).closest('li')!
    expect(within(message).getByText('bold').tagName).toBe('STRONG')
    expect(within(message).getByText('italic').tagName).toBe('EM')
    expect(within(message).getByText('old').tagName).toBe('S')
    expect(within(message).getByText('code').tagName).toBe('CODE')
    expect(within(message).getByText('two').closest('ol')).toBeInTheDocument()
    expect(within(message).getByText('# <b>plain</b>')).toBeInTheDocument()
    const link = within(message).getByRole('link', { name: 'docs' })
    expect(link).toHaveAttribute('href', 'https://example.com')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
  })

  it.each(['javascript:alert(1)', 'data:text/html,x', '/projects'])('never links to %s', async (address) => {
    mockMessages(comment(1, { message: `[click me](${address})` }))
    renderPage()

    await screen.findByText('click me')
    expect(screen.queryByRole('link', { name: 'click me' })).not.toBeInTheDocument()
  })

  it.each([
    ['Bold', '**Hello**'],
    ['Italic', '*Hello*'],
    ['Strikethrough', '~~Hello~~'],
    ['Code', '`Hello`'],
    ['Bulleted list', '- Hello'],
    ['Numbered list', '1. Hello'],
    ['Code block', '```\nHello\n```'],
  ])('formats the selected text with the %s button', async (name, message) => {
    const store = mockMessages()
    renderPage()

    typeText(await box(), 'Hello')
    selectAll(await box())
    await userEvent.click(screen.getByRole('button', { name }))
    expect(screen.getByRole('button', { name })).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(screen.getByRole('button', { name: 'Send' }))

    await waitFor(() => expect(store.sent).toEqual([{ message, attachmentIds: [] }]))
  })

  it('starts a new list item with Shift+Enter, and leaves the list from an empty one', async () => {
    const store = mockMessages()
    renderPage()

    typeText(await box(), '- one')
    pressEnter(await box(), { shiftKey: true })
    typeText(await box(), 'two')
    pressEnter(await box(), { shiftKey: true })
    pressEnter(await box(), { shiftKey: true })
    typeText(await box(), 'end')
    pressEnter(await box())

    await waitFor(() => expect(store.sent).toEqual([{ message: '- one\n- two\n\nend', attachmentIds: [] }]))
  })

  it('adds a link to the selected text, and refuses unsafe addresses', async () => {
    const store = mockMessages()
    renderPage()

    typeText(await box(), 'docs')
    selectAll(await box())
    await userEvent.click(screen.getByRole('button', { name: 'Link' }))
    const address = await screen.findByLabelText('Link address')
    await userEvent.type(address, 'javascript:alert(1){Enter}')
    expect(screen.getByText(/Enter a web address/)).toBeInTheDocument()
    await userEvent.clear(address)
    await userEvent.type(address, 'example.com/a{Enter}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(store.sent).toEqual([])
    await userEvent.click(screen.getByRole('button', { name: 'Send' }))

    await waitFor(() => expect(store.sent).toEqual([{ message: '[docs](https://example.com/a)', attachmentIds: [] }]))
  })
})

it('shows the ticket as yours after your message took it', async () => {
  const store = mockMessages()
  renderPage()
  const composer = await box()
  server.use(
    http.get(`${API}/api/projects/7/tickets/12`, () =>
      HttpResponse.json(ticket(12, store.sent.length > 0 ? { assignedToId: 'u1', assignedToName: 'Ann Lee' } : {})),
    ),
  )

  typeText(composer, 'On it')
  pressEnter(composer)

  expect(await screen.findByRole('button', { name: 'Release' })).toBeInTheDocument()
})

describe('files', () => {
  const file = (name: string, size = 5) => new File(['x'.repeat(size)], name)
  const choose = async (...files: File[]) => {
    await box()
    await userEvent.upload(screen.getByLabelText('Choose files'), files)
  }
  const send = () => screen.getByRole('button', { name: 'Send' })

  it('shows images as previews and other files as links', async () => {
    mockMessages(
      comment(1, { message: '', attachments: [attachment('a', 'photo.png', 'image/png'), attachment('b', 'report.pdf')] }),
    )
    renderPage()

    expect(await screen.findByRole('img', { name: 'photo.png' })).toHaveAttribute('src', `${API}/api/attachments/a`)
    expect(screen.getByRole('link', { name: 'photo.png' })).toHaveAttribute('href', `${API}/api/attachments/a`)
    expect(screen.getByRole('link', { name: /report.pdf.*2 kB/ })).toHaveAttribute('href', `${API}/api/attachments/b`)
  })

  it('uploads right away, waits for it, and sends files without any text', async () => {
    const store = mockMessages()
    const calls = mockUploads(attachment('a'), attachment('b'))
    let finishUploads = () => {}
    calls.holdUntil = new Promise((resolve) => (finishUploads = resolve))
    renderPage()

    await choose(file('a.txt'), file('b.txt'))
    expect(send()).toBeDisabled()
    finishUploads()
    await waitFor(() => expect(send()).toBeEnabled())
    pressEnter(await box())

    await waitFor(() => expect(store.sent).toEqual([{ message: '', attachmentIds: ['a', 'b'] }]))
    expect(calls.fileNames).toEqual(['a.txt', 'b.txt'])
    await waitFor(() => expect(screen.queryByRole('list', { name: 'Files to add' })).not.toBeInTheDocument())
    expect(send()).toBeDisabled()
  })

  it('removes a file again, also from the server', async () => {
    mockMessages()
    const calls = mockUploads(attachment('a'))
    renderPage()

    await choose(file('a.txt'))
    await waitFor(() => expect(send()).toBeEnabled())
    await userEvent.click(screen.getByRole('button', { name: 'Remove a.txt' }))

    expect(send()).toBeDisabled()
    await waitFor(() => expect(calls.deleted).toEqual(['a']))
  })

  it("explains what couldn't be added, and keeps the rest", async () => {
    const store = mockMessages()
    const calls = mockUploads(attachment('a'), "That file is empty.")
    renderPage()

    await choose(file('a.txt'), file('broken.txt'), file('huge.zip', 10 * 1024 * 1024 + 1))

    expect(await screen.findByText("broken.txt: That file is empty.")).toBeInTheDocument()
    expect(screen.getByText(/huge.zip: That file is too big/)).toBeInTheDocument()
    expect(calls.uploads).toBe(2)
    await userEvent.click(send())
    await waitFor(() => expect(store.sent).toEqual([{ message: '', attachmentIds: ['a'] }]))
  })

  it('takes at most five files', async () => {
    mockMessages()
    const calls = mockUploads(...['a', 'b', 'c', 'd', 'e'].map((id) => attachment(id)))
    renderPage()

    await choose(...['a', 'b', 'c', 'd', 'e', 'f'].map((name) => file(`${name}.txt`)))

    expect(await screen.findByText('Add at most 5 files.')).toBeInTheDocument()
    expect(calls.uploads).toBe(5)
  })

  it.each(['paste', 'drop'] as const)('adds files with %s', async (way) => {
    mockMessages()
    mockUploads(attachment('a', 'image.png', 'image/png'))
    renderPage()

    const data = { files: [file('image.png')], types: ['Files'], getData: () => '' }
    if (way === 'paste') fireEvent.paste(await box(), { clipboardData: data })
    else fireEvent.drop(await box(), { dataTransfer: data })

    expect(await screen.findByRole('button', { name: 'Remove image.png' })).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /^Remove/ })).toHaveLength(1)
    await waitFor(() => expect(send()).toBeEnabled())
  })

  it('pastes as text when the clipboard also holds a picture of it', async () => {
    mockMessages()
    renderPage()

    const data = { files: [file('image.png')], types: ['text/plain', 'Files'], getData: () => '' }
    fireEvent.paste(await box(), { clipboardData: data })

    expect(screen.queryByRole('button', { name: /^Remove/ })).not.toBeInTheDocument()
  })

  it("can't add files while editing a message", async () => {
    mockMessages(mine(1, { attachments: [attachment('a')] }))
    renderPage()

    await userEvent.click(await screen.findByRole('button', { name: 'Edit message' }))

    expect(screen.getAllByRole('button', { name: 'Add files' })).toHaveLength(1)
  })

  it('asks before leaving with unsent files', async () => {
    mockMessages()
    mockUploads(attachment('a'))
    const { router } = renderPage()
    await choose(file('a.txt'))

    await act(() => router.navigate(-1))

    expect(await screen.findByRole('dialog', { name: 'Discard your changes?' })).toBeInTheDocument()
  })
})

describe('editing and deleting messages', () => {
  it.each([
    [RoleType.Customer, false],
    [RoleType.Agent, false],
    [RoleType.Admin, true],
  ])('role %i can change own messages, and delete those of others: %s', async (role, canDeleteOthers) => {
    mockMessages(comment(1), mine(2))
    renderPage(role)

    const theirs = await bubble('Message 1')
    const own = await bubble('Message 2')
    expect(buttonIn(own, 'Edit message')).toBeInTheDocument()
    expect(buttonIn(own, 'Delete message')).toBeInTheDocument()
    expect(buttonIn(theirs, 'Edit message')).not.toBeInTheDocument()
    expect(buttonIn(theirs, 'Delete message') !== null).toBe(canDeleteOthers)
  })

  it('saves an edited message', async () => {
    const store = mockMessages(mine(2))
    renderPage()

    await userEvent.click(buttonIn(await bubble('Message 2'), 'Edit message')!)
    const field = screen.getByLabelText('Edit your message')
    expect(field).toHaveTextContent('Message 2')
    moveCaretToEnd(field)
    typeText(field, ' fixed')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(screen.queryByLabelText('Edit your message')).not.toBeInTheDocument())
    expect(within(await bubble('Message 2 fixed')).getByText(/edited/)).toBeInTheDocument()
    expect(store.sent).toEqual([{ message: 'Message 2 fixed' }])
  })

  it('sends nothing when the message did not change', async () => {
    const store = mockMessages(mine(2))
    renderPage()

    await userEvent.click(buttonIn(await bubble('Message 2'), 'Edit message')!)
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(screen.queryByLabelText('Edit your message')).not.toBeInTheDocument())
    expect(store.sent).toEqual([])
  })

  it('asks before throwing away an edit', async () => {
    mockMessages(mine(2))
    renderPage()

    await userEvent.click(buttonIn(await bubble('Message 2'), 'Edit message')!)
    typeText(screen.getByLabelText('Edit your message'), '!')
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Discard' }))

    expect(await bubble('Message 2')).toBeInTheDocument()
  })

  it('deletes only after you confirm', async () => {
    const store = mockMessages(mine(2))
    renderPage()

    await userEvent.click(buttonIn(await bubble('Message 2'), 'Delete message')!)
    await userEvent.click(await screen.findByRole('button', { name: 'Keep it' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(store.deleted).toEqual([])

    await userEvent.click(buttonIn(await bubble('Message 2'), 'Delete message')!)
    await userEvent.click(await screen.findByRole('button', { name: 'Delete' }))
    expect(await screen.findByText('No messages yet.')).toBeInTheDocument()
    expect(store.deleted).toEqual([2])
  })

  it('explains when deleting fails', async () => {
    mockMessages(mine(2))
    server.use(http.delete(`${url}/2`, () => HttpResponse.error()))
    renderPage()

    await userEvent.click(buttonIn(await bubble('Message 2'), 'Delete message')!)
    await userEvent.click(await screen.findByRole('button', { name: 'Delete' }))

    expect(await within(screen.getByRole('dialog')).findByText(/Can't reach the server/)).toBeInTheDocument()
  })
})

describe('leaving with unsaved text', () => {
  it.each(['a message', 'the ticket', 'both'])('asks when %s is half-written', async (what) => {
    mockMessages()
    const { router } = renderPage()
    await box()
    if (what !== 'a message') {
      await userEvent.click(screen.getByRole('button', { name: 'Edit ticket' }))
      await userEvent.type(screen.getByLabelText('Title'), '!')
    }
    if (what !== 'the ticket') typeText(await box(), 'Half')

    await act(() => router.navigate(-1))
    await userEvent.click(await screen.findByRole('button', { name: 'Discard' }))

    expect(await screen.findByText('Ticket list')).toBeInTheDocument()
  })

  it('still asks about a half-written message after the ticket edit is cancelled', async () => {
    mockMessages()
    const { router } = renderPage()
    typeText(await box(), 'Half')
    await userEvent.click(screen.getByRole('button', { name: 'Edit ticket' }))
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))

    await act(() => router.navigate(-1))

    expect(await screen.findByRole('dialog', { name: 'Discard your changes?' })).toBeInTheDocument()
    expect(await box()).toHaveTextContent('Half')
  })

  it('does not ask once the message is sent', async () => {
    mockMessages()
    const { router } = renderPage()
    typeText(await box(), 'Done')
    pressEnter(await box())
    await waitFor(async () => expect(await box()).toHaveTextContent(/^$/))

    await act(() => router.navigate(-1))

    expect(await screen.findByText('Ticket list')).toBeInTheDocument()
  })
})

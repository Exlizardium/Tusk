import { act, screen, waitFor, waitForElementToBeRemoved } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { beforeEach, describe, expect, it } from 'vitest'
import { TicketPriority } from '../api/enums'
import { projectTicketsQuery } from '../api/tickets'
import { attachment, mockUploads } from '../test/attachments'
import { pressEnter, typeText } from '../test/editor'
import { renderWithQueryClient } from '../test/render'
import { API, server } from '../test/server'
import { ticket } from '../test/tickets'
import CreateTicketPage from './CreateTicketPage'

const website = { id: 7, version: 1, name: 'Website', description: null, createdAt: '2026-01-01T12:00:00Z', createdById: null }

function renderPage() {
  const router = createMemoryRouter(
    [
      { path: '/projects/:projectId/tickets', element: <p>Ticket list</p> },
      { path: '/projects/:projectId/tickets/new', element: <CreateTicketPage /> },
      { path: '/projects/:projectId/tickets/:ticketId', element: <p>Ticket page</p> },
    ],
    { initialEntries: ['/projects/7/tickets', '/projects/7/tickets/new'] },
  )
  return { router, ...renderWithQueryClient(<RouterProvider router={router} />) }
}

function mockCreate(respond: () => Response = () => HttpResponse.json(ticket(12), { status: 201 })) {
  const bodies: unknown[] = []
  server.use(
    http.post(`${API}/api/projects/7/tickets`, async ({ request }) => {
      bodies.push(await request.json())
      return respond()
    }),
  )
  return bodies
}

const submit = () => userEvent.click(screen.getByRole('button', { name: 'Create ticket' }))

beforeEach(() => {
  server.use(http.get(`${API}/api/projects/7`, () => HttpResponse.json(website)))
})

describe('CreateTicketPage', () => {
  it('creates the ticket, opens it, and marks the ticket lists as outdated', async () => {
    const bodies = mockCreate()
    const { client, router } = renderPage()
    const list = projectTicketsQuery('7', { page: 1 })
    client.setQueryData(list.queryKey, { items: [], page: 1, pageSize: 20, totalCount: 0, totalPages: 0 })

    await userEvent.type(await screen.findByLabelText('Title'), '  Login is broken ')
    const description = screen.getByLabelText('Description')
    typeText(description, 'Line one')
    pressEnter(description)
    typeText(description, 'Line two')
    await userEvent.click(screen.getByRole('combobox', { name: 'Priority' }))
    await userEvent.click(screen.getByRole('option', { name: 'High' }))
    await submit()

    expect(await screen.findByText('Ticket page')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/projects/7/tickets/12')
    expect(bodies).toEqual([
      { title: 'Login is broken', description: 'Line one\n\nLine two', priority: TicketPriority.High, attachmentIds: [] },
    ])
    expect(client.getQueryState(list.queryKey)?.isInvalidated).toBe(true)
  })

  it('names the project, starts at medium priority, and sends an empty description as null', async () => {
    const bodies = mockCreate()
    renderPage()

    expect(await screen.findByText('Website')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'New ticket' })).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Title'), 'Short')
    await submit()

    await screen.findByText('Ticket page')
    expect(bodies).toEqual([{ title: 'Short', description: null, priority: TicketPriority.Medium, attachmentIds: [] }])
  })

  it('sends the uploaded files with the ticket', async () => {
    const bodies = mockCreate()
    mockUploads(attachment('a'))
    renderPage()

    await userEvent.type(await screen.findByLabelText('Title'), 'With file')
    await userEvent.upload(screen.getByLabelText('Choose files'), new File(['x'], 'a.txt'))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Create ticket' })).toBeEnabled())
    await submit()

    await screen.findByText('Ticket page')
    expect(bodies).toMatchObject([{ title: 'With file', attachmentIds: ['a'] }])
  })

  it.each(['', '   '])('asks for a title when it is %j, without calling the API', async (title) => {
    const bodies = mockCreate()
    renderPage()

    const field = await screen.findByLabelText('Title')
    if (title) await userEvent.type(field, title)
    await submit()

    expect(await screen.findByText('Enter a title.')).toBeInTheDocument()
    expect(bodies).toEqual([])
  })

  it('says when the title or description is too long', async () => {
    const bodies = mockCreate()
    renderPage()

    await userEvent.click(await screen.findByLabelText('Title'))
    await userEvent.paste('t'.repeat(201))
    typeText(screen.getByLabelText('Description'), 'd'.repeat(4001))
    await submit()

    expect(await screen.findByText('Use at most 200 characters.')).toBeInTheDocument()
    expect(screen.getByText('Use at most 4000 characters.')).toBeInTheDocument()
    expect(bodies).toEqual([])
  })

  it("shows the API's message under the field and keeps the text", async () => {
    mockCreate(() =>
      HttpResponse.json({ title: 'Invalid', status: 400, errors: { Title: ['That title is not allowed.'] } }, { status: 400 }),
    )
    renderPage()

    await userEvent.type(await screen.findByLabelText('Title'), 'Nope')
    await submit()

    expect(await screen.findByText('That title is not allowed.')).toBeInTheDocument()
    expect(screen.getByLabelText('Title')).toHaveValue('Nope')
  })

  it('shows any other error above the form and keeps the text', async () => {
    mockCreate(() => HttpResponse.error())
    renderPage()

    await userEvent.type(await screen.findByLabelText('Title'), 'Offline')
    await submit()

    expect(await screen.findByRole('alert')).toHaveTextContent("Can't reach the server")
    expect(screen.getByLabelText('Title')).toHaveValue('Offline')
  })

  it('links back to the project, and says when the project does not exist', async () => {
    const { unmount } = renderPage()
    expect(await screen.findByRole('link', { name: 'Cancel' })).toHaveAttribute('href', '/projects/7/tickets')
    unmount()

    server.use(http.get(`${API}/api/projects/7`, () => new HttpResponse(null, { status: 404 })))
    renderPage()
    expect(await screen.findByRole('heading', { name: 'Project not found' })).toBeInTheDocument()
  })
})

describe('leaving a half-filled ticket', () => {
  it.each(['link', 'back button'])('asks first when using the %s, and keeps the text if you stay', async (way) => {
    const { router } = renderPage()
    await userEvent.type(await screen.findByLabelText('Title'), 'Half done')
    const leave = () =>
      way === 'link' ? userEvent.click(screen.getByRole('link', { name: 'Cancel' })) : act(() => router.navigate(-1))

    await leave()
    expect(await screen.findByRole('dialog', { name: 'Discard your changes?' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Keep editing' }))
    await waitForElementToBeRemoved(() => screen.queryByRole('dialog'))
    expect(screen.getByLabelText('Title')).toHaveValue('Half done')

    await leave()
    await userEvent.click(await screen.findByRole('button', { name: 'Discard' }))
    expect(await screen.findByText('Ticket list')).toBeInTheDocument()
  })

  it('does not ask when nothing was typed, or when it was all removed again', async () => {
    renderPage()
    await userEvent.type(await screen.findByLabelText('Title'), 'Oops')
    await userEvent.clear(screen.getByLabelText('Title'))

    await userEvent.click(screen.getByRole('link', { name: 'Cancel' }))

    expect(await screen.findByText('Ticket list')).toBeInTheDocument()
  })

  it('warns before closing the tab only when there is something to lose', async () => {
    renderPage()
    const closeTab = () => {
      const event = new Event('beforeunload', { cancelable: true })
      window.dispatchEvent(event)
      return event.defaultPrevented
    }

    await screen.findByLabelText('Title')
    expect(closeTab()).toBe(false)
    await userEvent.type(screen.getByLabelText('Title'), 'Half done')
    expect(closeTab()).toBe(true)
  })

  it('still asks after saving has failed', async () => {
    mockCreate(() => HttpResponse.error())
    renderPage()
    await userEvent.type(await screen.findByLabelText('Title'), 'Half done')
    await submit()
    await screen.findByRole('alert')

    await userEvent.click(screen.getByRole('link', { name: 'Cancel' }))

    expect(await screen.findByRole('dialog', { name: 'Discard your changes?' })).toBeInTheDocument()
  })
})

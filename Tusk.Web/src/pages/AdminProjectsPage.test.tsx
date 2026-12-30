import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { createMemoryRouter, Link } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { describe, expect, it } from 'vitest'
import type { ProjectDto } from '../api/types'
import { renderWithQueryClient } from '../test/render'
import { API, server } from '../test/server'
import AdminProjectsPage from './AdminProjectsPage'

const website: ProjectDto = {
  id: 7,
  version: 1,
  name: 'Website',
  description: 'Customer portal',
  createdAt: '2026-03-15T12:00:00Z',
  createdById: 'u1',
}

function mockProjects(...projects: ProjectDto[]) {
  const store = { projects, saves: [] as unknown[], deleted: [] as string[], ticketCount: 3 }
  const find = (id: unknown) => store.projects.find((project) => String(project.id) === id)
  server.use(
    http.get(`${API}/api/projects`, () =>
      HttpResponse.json({
        items: store.projects,
        page: 1,
        pageSize: 20,
        totalCount: store.projects.length,
        totalPages: 1,
      }),
    ),
    http.get(`${API}/api/projects/:id`, ({ params }) => HttpResponse.json(find(params.id))),
    http.get(`${API}/api/projects/:id/tickets`, () =>
      HttpResponse.json({ items: [], page: 1, pageSize: 1, totalCount: store.ticketCount, totalPages: 1 }),
    ),
    http.post(`${API}/api/projects`, async ({ request }) => {
      const body = (await request.json()) as Pick<ProjectDto, 'name' | 'description'>
      store.saves.push(body)
      const created = { ...website, ...body, id: 8 }
      store.projects = [created, ...store.projects]
      return HttpResponse.json(created, { status: 201 })
    }),
    http.put(`${API}/api/projects/:id`, async ({ request, params }) => {
      const body = (await request.json()) as Pick<ProjectDto, 'name' | 'description' | 'version'>
      store.saves.push(body)
      const current = find(params.id)!
      if (body.version !== current.version) return HttpResponse.json(current, { status: 409 })
      const saved = { ...current, ...body, version: body.version + 1 }
      store.projects = store.projects.map((project) => (project === current ? saved : project))
      return HttpResponse.json(saved)
    }),
    http.delete(`${API}/api/projects/:id`, ({ params }) => {
      store.deleted.push(String(params.id))
      store.projects = store.projects.filter((project) => String(project.id) !== params.id)
      return new HttpResponse(null, { status: 204 })
    }),
  )
  return store
}

function renderPage() {
  const router = createMemoryRouter(
    [
      {
        path: '/admin/projects',
        element: (
          <>
            <Link to="/elsewhere">Elsewhere</Link>
            <AdminProjectsPage />
          </>
        ),
      },
      { path: '/elsewhere', element: <p>Another page</p> },
      { path: '/projects/:projectId/tickets', element: <p>Tickets page</p> },
    ],
    { initialEntries: ['/admin/projects'] },
  )
  renderWithQueryClient(<RouterProvider router={router} />)
  return router
}

const click = (name: string) => userEvent.click(screen.getByRole('button', { name }))
const open = async (name: string) => userEvent.click(await screen.findByRole('button', { name }))
const dialog = () => screen.getByRole('dialog')
const waitForClosed = () => waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

async function retype(label: string, text: string) {
  await userEvent.clear(within(dialog()).getByLabelText(label))
  await userEvent.type(within(dialog()).getByLabelText(label), text)
}

describe('AdminProjectsPage', () => {
  it('opens the tickets from the name, but not from the row buttons', async () => {
    mockProjects(website)
    renderPage()

    await open('Edit Website')
    expect(screen.queryByText('Tickets page')).not.toBeInTheDocument()
    await click('Cancel')
    await waitForClosed()

    await userEvent.click(screen.getByRole('link', { name: 'Website' }))
    expect(screen.getByText('Tickets page')).toBeInTheDocument()
  })

  it('creates a project and shows it in the list', async () => {
    const store = mockProjects()
    renderPage()
    await screen.findByText('There are no projects yet.')

    await click('New project')
    await userEvent.type(screen.getByLabelText('Name'), '  Shop ')
    await click('Create project')

    expect(await screen.findByRole('link', { name: 'Shop' })).toBeInTheDocument()
    await waitForClosed()
    expect(store.saves).toEqual([{ name: 'Shop', description: null }])
  })

  it('asks for a name before sending anything', async () => {
    const store = mockProjects(website)
    renderPage()

    await open('New project')
    await userEvent.type(screen.getByLabelText('Name'), '  ')
    await click('Create project')

    expect(await screen.findByText('Enter a name.')).toBeInTheDocument()
    expect(store.saves).toEqual([])
  })

  it('keeps the window open and shows the reason when the name is taken', async () => {
    mockProjects(website)
    server.use(
      http.post(`${API}/api/projects`, () =>
        HttpResponse.json({ status: 409, title: "There's already a project with this name." }, { status: 409 }),
      ),
    )
    renderPage()

    await open('New project')
    await userEvent.type(screen.getByLabelText('Name'), 'Website')
    await click('Create project')

    expect(await within(dialog()).findByRole('alert')).toHaveTextContent("There's already a project with this name.")
    expect(screen.getByLabelText('Name')).toHaveValue('Website')
  })

  it('asks before throwing away typed text, also when leaving the page', async () => {
    mockProjects(website)
    const router = renderPage()

    await open('New project')
    await userEvent.type(screen.getByLabelText('Name'), 'Shop')
    await click('Cancel')
    expect(await screen.findByText('Discard your changes?')).toBeInTheDocument()
    await click('Keep editing')
    await waitFor(() => expect(screen.queryByText('Discard your changes?')).not.toBeInTheDocument())
    expect(screen.getByLabelText('Name')).toHaveValue('Shop')

    void router.navigate('/elsewhere')
    expect(await screen.findByText('Discard your changes?')).toBeInTheDocument()
    await click('Discard')
    expect(await screen.findByText('Another page')).toBeInTheDocument()
  })
})

describe('editing a project', () => {
  it('saves the changes with the version it started from', async () => {
    const store = mockProjects(website)
    renderPage()

    await open('Edit Website')
    await retype('Name', 'Web shop')
    await click('Save')

    expect(await screen.findByRole('link', { name: 'Web shop' })).toBeInTheDocument()
    await waitForClosed()
    expect(store.saves).toEqual([{ name: 'Web shop', description: 'Customer portal', version: 1 }])
  })

  it('sends nothing when nothing changed', async () => {
    const store = mockProjects(website)
    renderPage()

    await open('Edit Website')
    await click('Save')

    await waitForClosed()
    expect(store.saves).toEqual([])
  })

  it('combines changes to different fields without asking', async () => {
    const store = mockProjects(website)
    renderPage()

    await open('Edit Website')
    await retype('Name', 'Mine')
    store.projects = [{ ...website, description: 'Theirs', version: 2 }]
    await click('Save')

    await waitForClosed()
    expect(store.projects[0]).toMatchObject({ name: 'Mine', description: 'Theirs', version: 3 })
  })

  it.each([
    ['Keep mine', 'Mine'],
    ['Use theirs', 'Theirs'],
  ])('lets the admin choose when both changed the name: %s', async (choice, expected) => {
    const store = mockProjects(website)
    renderPage()

    await open('Edit Website')
    await retype('Name', 'Mine')
    await retype('Description', 'My text')
    store.projects = [{ ...website, name: 'Theirs', version: 2 }]
    await click('Save')

    expect(await screen.findByRole('group', { name: 'Their name' })).toHaveTextContent('Theirs')
    expect(screen.queryByRole('group', { name: 'Their description' })).not.toBeInTheDocument()
    expect(store.projects[0].version).toBe(2)

    await click(choice)

    await waitForClosed()
    expect(store.projects[0]).toMatchObject({ name: expected, description: 'My text', version: 3 })
  })
})

describe('deleting a project', () => {
  it.each([
    [0, 'It has no tickets.'],
    [1, 'This also deletes its 1 ticket, with all messages and files.'],
    [12, 'This also deletes its 12 tickets, with all messages and files.'],
  ])('says what is lost with %i tickets', async (count, text) => {
    mockProjects(website).ticketCount = count
    renderPage()

    await open('Delete Website')

    expect(await within(dialog()).findByText(text, { exact: false })).toBeInTheDocument()
  })

  it('needs the exact project name first', async () => {
    const store = mockProjects(website)
    renderPage()

    await open('Delete Website')
    const input = await screen.findByLabelText('Project name')
    const confirm = screen.getByRole('button', { name: 'Delete project' })
    expect(confirm).toBeDisabled()
    await userEvent.type(input, 'website{Enter}')
    expect(confirm).toBeDisabled()
    expect(store.deleted).toEqual([])

    await userEvent.clear(input)
    await userEvent.type(input, 'Website')
    await userEvent.click(confirm)

    expect(await screen.findByText('There are no projects yet.')).toBeInTheDocument()
    await waitForClosed()
    expect(store.deleted).toEqual(['7'])
  })

  it("doesn't allow deleting while the number of tickets is unknown", async () => {
    mockProjects(website)
    server.use(http.get(`${API}/api/projects/:id/tickets`, () => new HttpResponse(null, { status: 403 })))
    renderPage()

    await open('Delete Website')

    expect(await within(dialog()).findByRole('alert')).toHaveTextContent("You don't have permission to do that.")
    expect(screen.queryByLabelText('Project name')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Delete project' })).toBeDisabled()
  })

  it('shows the reason when deleting fails', async () => {
    mockProjects(website)
    server.use(
      http.delete(
        `${API}/api/projects/:id`,
        () => new HttpResponse('This project no longer exists.', { status: 404, headers: { 'Content-Type': 'text/plain' } }),
      ),
    )
    renderPage()

    await open('Delete Website')
    await userEvent.type(await screen.findByLabelText('Project name'), 'Website{Enter}')

    expect(await within(dialog()).findByRole('alert')).toHaveTextContent('This project no longer exists.')
  })
})

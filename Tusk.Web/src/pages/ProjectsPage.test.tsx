import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { describe, expect, it } from 'vitest'
import type { ProjectDto } from '../api/types'
import { renderWithQueryClient } from '../test/render'
import { API, server } from '../test/server'
import ProjectsPage from './ProjectsPage'

const PAGE_SIZE = 20

function project(id: number, overrides: Partial<ProjectDto> = {}): ProjectDto {
  return {
    id,
    version: 1,
    name: `Project ${id}`,
    description: `Description ${id}`,
    createdAt: '2026-03-15T12:00:00Z',
    createdById: 'u1',
    ...overrides,
  }
}

function mockProjects(projects: ProjectDto[]) {
  const requests: string[] = []
  server.use(
    http.get(`${API}/api/projects`, ({ request }) => {
      const { search, searchParams } = new URL(request.url)
      requests.push(search)
      const page = Number(searchParams.get('page'))
      const pageSize = Number(searchParams.get('pageSize'))
      return HttpResponse.json({
        items: projects.slice((page - 1) * pageSize, page * pageSize),
        page,
        pageSize,
        totalCount: projects.length,
        totalPages: Math.ceil(projects.length / pageSize),
      })
    }),
  )
  return requests
}

const manyProjects = Array.from({ length: PAGE_SIZE * 2 + 5 }, (_, index) => project(index + 1))

function CurrentUrl() {
  const { pathname, search } = useLocation()
  return <output>{pathname + search}</output>
}

function renderProjectsPage(url = '/projects') {
  return renderWithQueryClient(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/projects" element={<ProjectsPage />} />
        <Route path="/projects/:projectId/tickets" element={<p>Tickets page</p>} />
      </Routes>
      <CurrentUrl />
    </MemoryRouter>,
  )
}

const currentUrl = () => screen.getByRole('status').textContent

describe('ProjectsPage', () => {
  it('shows name, description and created date', async () => {
    mockProjects([project(7, { name: 'Website', description: 'Customer portal' })])
    renderProjectsPage()

    const row = (await screen.findByRole('link', { name: 'Website' })).closest('tr')!
    expect(within(row).getByText('Customer portal')).toBeInTheDocument()
    expect(within(row).getByText(/2026/)).toHaveTextContent(/15/)
  })

  it.each(['Website', 'Customer portal'])('opens the tickets when clicking %j in a row', async (text) => {
    mockProjects([project(7, { name: 'Website', description: 'Customer portal' })])
    renderProjectsPage()

    await userEvent.click(await screen.findByText(text))

    expect(screen.getByText('Tickets page')).toBeInTheDocument()
    expect(currentUrl()).toBe('/projects/7/tickets')
  })

  it('keeps the full text of a long description available on hover', async () => {
    const description = 'long '.repeat(50).trim()
    mockProjects([project(1, { description })])
    renderProjectsPage()

    expect(await screen.findByText(description)).toHaveAttribute('title', description)
  })

  it('handles a project without a description', async () => {
    mockProjects([project(1, { description: null })])
    renderProjectsPage()

    expect(await screen.findByRole('link', { name: 'Project 1' })).toBeInTheDocument()
    expect(screen.queryByText('null')).not.toBeInTheDocument()
  })

  it('shows a message instead of a table when there are no projects', async () => {
    mockProjects([])
    renderProjectsPage()

    expect(await screen.findByText('There are no projects yet.')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
  })

  it('shows the error with a retry when loading fails', async () => {
    server.use(http.get(`${API}/api/projects`, () => new HttpResponse(null, { status: 403 })))
    renderProjectsPage()

    expect(await screen.findByRole('alert')).toHaveTextContent("You don't have permission to do that.")

    mockProjects([project(1)])
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('link', { name: 'Project 1' })).toBeInTheDocument()
  })
})

describe('ProjectsPage paging', () => {
  it('asks for 20 projects and hides the page links when they all fit', async () => {
    const requests = mockProjects([project(1)])
    renderProjectsPage()

    await screen.findByRole('link', { name: 'Project 1' })
    expect(requests).toEqual(['?page=1&pageSize=20'])
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
  })

  it('puts the chosen page in the address and keeps other parameters', async () => {
    mockProjects(manyProjects)
    renderProjectsPage('/projects?sort=name')

    await userEvent.click(await screen.findByRole('link', { name: 'Go to page 2' }))

    expect(await screen.findByRole('link', { name: 'Project 21' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Project 1' })).not.toBeInTheDocument()
    expect(currentUrl()).toBe('/projects?sort=name&page=2')
  })

  it('opens the page given in the address', async () => {
    const requests = mockProjects(manyProjects)
    renderProjectsPage('/projects?page=3')

    expect(await screen.findByRole('link', { name: 'Project 45' })).toBeInTheDocument()
    expect(requests).toEqual(['?page=3&pageSize=20'])
  })

  it.each(['0', '-2', 'abc', '1.5', '99999999999'])('treats page=%s as page 1', async (page) => {
    const requests = mockProjects(manyProjects)
    renderProjectsPage(`/projects?page=${page}`)

    expect(await screen.findByRole('link', { name: 'Project 1' })).toBeInTheDocument()
    expect(requests).toEqual(['?page=1&pageSize=20'])
  })

  it('goes to the last page when the address points past it', async () => {
    mockProjects(manyProjects)
    renderProjectsPage('/projects?page=9')

    expect(await screen.findByRole('link', { name: 'Project 45' })).toBeInTheDocument()
    await waitFor(() => expect(currentUrl()).toBe('/projects?page=3'))
  })
})

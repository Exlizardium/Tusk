import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { MemoryRouter, Route, Routes } from 'react-router'
import { describe, expect, it } from 'vitest'
import { currentUserQuery } from '../api/auth'
import { RoleType } from '../api/enums'
import { createTestQueryClient, renderWithQueryClient } from '../test/render'
import { API, server } from '../test/server'
import LoginPage from './LoginPage'

const user = { id: 'u1', fullName: 'Ann Lee', email: 'ann@x.test', role: RoleType.Customer }

function renderLoginPage(client = createTestQueryClient()) {
  return renderWithQueryClient(
    <MemoryRouter initialEntries={['/login']}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/projects" element={<p>Projects page</p>} />
      </Routes>
    </MemoryRouter>,
    client,
  )
}

function mockLogin(respond: () => Response | Promise<Response>) {
  const bodies: unknown[] = []
  server.use(
    http.post(`${API}/api/auth/login`, async ({ request }) => {
      bodies.push(await request.json())
      return respond()
    }),
  )
  return bodies
}

function mockCurrentUser(respond: () => Response) {
  server.use(http.get(`${API}/api/auth/me`, respond))
}

const loginSucceeded = () => HttpResponse.json({ token: 't', expiration: '2030-01-01T00:00:00Z' })

async function submitCredentials() {
  await userEvent.type(screen.getByLabelText('Email'), 'ann@x.test')
  await userEvent.type(screen.getByLabelText('Password'), 'Passw0rd!')
  await userEvent.click(screen.getByRole('button', { name: 'Log in' }))
}

describe('LoginPage', () => {
  it('logs in, loads the current user and goes to the projects page', async () => {
    const bodies = mockLogin(loginSucceeded)
    mockCurrentUser(() => HttpResponse.json(user))
    const { client } = renderLoginPage()

    await submitCredentials()

    expect(await screen.findByText('Projects page')).toBeInTheDocument()
    expect(bodies).toEqual([{ email: 'ann@x.test', password: 'Passw0rd!' }])
    expect(client.getQueryData(currentUserQuery.queryKey)).toEqual(user)
  })

  it('discards data cached for a previous user', async () => {
    mockLogin(loginSucceeded)
    mockCurrentUser(() => HttpResponse.json(user))
    const client = createTestQueryClient()
    client.setQueryData(currentUserQuery.queryKey, { ...user, id: 'previous' })
    client.setQueryData(['tickets'], ['previous user ticket'])
    renderLoginPage(client)

    await submitCredentials()

    expect(await screen.findByText('Projects page')).toBeInTheDocument()
    expect(client.getQueryData(currentUserQuery.queryKey)).toEqual(user)
    expect(client.getQueryData(['tickets'])).toBeUndefined()
  })

  it.each([
    [401, "That email or password isn't right."],
    [423, 'Too many failed attempts. Wait a few minutes and try again.'],
  ])('shows the API message on a %i and stays on the page', async (status, message) => {
    mockLogin(() => HttpResponse.text(message, { status }))
    renderLoginPage()

    await submitCredentials()

    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    expect(screen.getByLabelText('Email')).toHaveValue('ann@x.test')
    expect(screen.getByRole('button', { name: 'Log in' })).toBeEnabled()
  })

  it('asks to confirm the email first, and can go back to log in', async () => {
    let confirmed = false
    const resent: unknown[] = []
    mockLogin(() =>
      confirmed ? loginSucceeded() : HttpResponse.text('Confirm your email before you log in.', { status: 403 }),
    )
    mockCurrentUser(() => HttpResponse.json(user))
    server.use(
      http.post(`${API}/api/auth/resend-confirmation`, async ({ request }) => {
        resent.push(await request.json())
        return new HttpResponse(null, { status: 204 })
      }),
    )
    renderLoginPage()

    await submitCredentials()
    expect(await screen.findByRole('heading', { name: 'Check your email' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Send again' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Sent.')
    expect(resent).toEqual([{ email: 'ann@x.test' }])

    confirmed = true
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }))
    expect(await screen.findByLabelText('Email')).toHaveValue('ann@x.test')
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }))
    expect(await screen.findByText('Projects page')).toBeInTheDocument()
  })

  it('explains the problem when the login cookie was not kept', async () => {
    mockLogin(loginSucceeded)
    mockCurrentUser(() => new HttpResponse(null, { status: 401 }))
    renderLoginPage()

    await submitCredentials()

    expect(await screen.findByRole('alert')).toHaveTextContent("Your browser didn't keep the login cookie.")
    expect(screen.queryByText('Projects page')).not.toBeInTheDocument()
  })

  it('requires both fields and sends nothing until they are filled in', async () => {
    const bodies = mockLogin(loginSucceeded)
    renderLoginPage()

    await userEvent.click(screen.getByRole('button', { name: 'Log in' }))

    expect(await screen.findByText('Enter your email.')).toBeInTheDocument()
    expect(screen.getByText('Enter your password.')).toBeInTheDocument()
    expect(screen.getByLabelText('Email')).toHaveFocus()
    expect(bodies).toEqual([])
  })

  it('disables the button while logging in', async () => {
    let finish = () => {}
    const pending = new Promise<void>((resolve) => {
      finish = resolve
    })
    mockLogin(async () => {
      await pending
      return loginSucceeded()
    })
    mockCurrentUser(() => HttpResponse.json(user))
    renderLoginPage()

    await submitCredentials()

    expect(screen.getByRole('button', { name: /Log in/ })).toBeDisabled()
    finish()
    expect(await screen.findByText('Projects page')).toBeInTheDocument()
  })
})

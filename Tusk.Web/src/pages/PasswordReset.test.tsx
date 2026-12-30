import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { describe, expect, it } from 'vitest'
import { currentUserQuery } from '../api/auth'
import { RoleType } from '../api/enums'
import { createRoutes } from '../router'
import { createTestQueryClient, renderWithQueryClient } from '../test/render'
import { API, server } from '../test/server'

const LINK = '/reset-password#userId=u1&token=ab%2Bc%3D%3D'
const noContent = () => new HttpResponse(null, { status: 204 })

function open(path: string) {
  server.use(http.get(`${API}/api/auth/me`, () => new HttpResponse(null, { status: 401 })))
  const client = createTestQueryClient()
  const router = createMemoryRouter(createRoutes(client), { initialEntries: [path] })
  renderWithQueryClient(<RouterProvider router={router} />, client)
  return { client, currentUrl: () => router.state.location.pathname + router.state.location.search }
}

function mockPost(path: string, respond: (attempt: number) => Response) {
  const bodies: unknown[] = []
  server.use(
    http.post(`${API}/api/auth/${path}`, async ({ request }) => {
      bodies.push(await request.json())
      return respond(bodies.length)
    }),
  )
  return bodies
}

async function requestLink() {
  await userEvent.type(await screen.findByLabelText('Email'), 'ann@x.test')
  await userEvent.click(screen.getByRole('button', { name: 'Send link' }))
}

async function savePassword(password = 'N3w-password!', confirmPassword = password) {
  await userEvent.type(await screen.findByLabelText('New password'), password)
  await userEvent.type(screen.getByLabelText('Confirm password'), confirmPassword)
  await userEvent.click(screen.getByRole('button', { name: 'Save password' }))
}

describe('ForgotPasswordPage', () => {
  it('is reached from login, sends the link, and goes back with the return address', async () => {
    const bodies = mockPost('forgot-password', noContent)
    const { currentUrl } = open('/login?returnTo=%2Fmy-tickets')

    await userEvent.click(await screen.findByRole('link', { name: 'Forgot password?' }))
    await requestLink()

    expect(await screen.findByText(/If there's an account for/)).toHaveTextContent('ann@x.test')
    await userEvent.click(screen.getByRole('button', { name: 'Send again' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Sent.')
    expect(bodies).toEqual([{ email: 'ann@x.test' }, { email: 'ann@x.test' }])

    await userEvent.click(screen.getByRole('button', { name: 'Log in' }))
    expect(await screen.findByLabelText('Password')).toBeInTheDocument()
    expect(currentUrl()).toBe('/login?returnTo=%2Fmy-tickets')
  })

  it('shows why the link could not be sent, and can try again', async () => {
    mockPost('forgot-password', (attempt) =>
      attempt === 1 ? HttpResponse.text('Give it a minute.', { status: 429 }) : noContent(),
    )
    open('/forgot-password')

    await requestLink()
    expect(await screen.findByRole('alert')).toHaveTextContent('Give it a minute.')

    await userEvent.click(screen.getByRole('button', { name: 'Send link' }))
    expect(await screen.findByRole('heading', { name: 'Check your email' })).toBeInTheDocument()
  })

  it('shows a wrong address on the field', async () => {
    const message = "That doesn't look like a valid email."
    mockPost('forgot-password', () =>
      HttpResponse.json({ title: 'Invalid', status: 400, errors: { Email: [message] } }, { status: 400 }),
    )
    open('/forgot-password')

    await requestLink()

    expect(await screen.findByText(message)).toBeInTheDocument()
    expect(screen.getByLabelText('Email')).toBeInvalid()
  })
})

describe('ResetPasswordPage', () => {
  it('saves the new password and leads to login, even if someone was logged in', async () => {
    const bodies = mockPost('reset-password', noContent)
    const { client, currentUrl } = open(LINK)
    client.setQueryData(currentUserQuery.queryKey, {
      id: 'u1',
      fullName: 'Ann Lee',
      email: 'ann@x.test',
      role: RoleType.Customer,
    })

    await savePassword()

    expect(await screen.findByText(/Your new password is set/)).toBeInTheDocument()
    expect(bodies).toEqual([{ userId: 'u1', token: 'ab+c==', password: 'N3w-password!' }])
    await userEvent.click(screen.getByRole('link', { name: 'Log in' }))
    expect(await screen.findByLabelText('Email')).toBeInTheDocument()
    expect(currentUrl()).toBe('/login')
  })

  it('explains a weak password and can try again', async () => {
    mockPost('reset-password', (attempt) =>
      attempt === 1
        ? HttpResponse.json([{ code: 'PasswordTooShort', description: 'Too short.' }], { status: 400 })
        : noContent(),
    )
    open(LINK)

    await savePassword('abc')
    expect(await screen.findByText(/^Use at least 6 characters/)).toBeInTheDocument()

    await savePassword('N3w-password!')
    expect(await screen.findByText(/Your new password is set/)).toBeInTheDocument()
  })

  it('does not send passwords that differ', async () => {
    const bodies = mockPost('reset-password', noContent)
    open(LINK)

    await savePassword('N3w-password!', 'Different1!')

    expect(await screen.findByText("The passwords don't match.")).toBeInTheDocument()
    expect(bodies).toEqual([])
  })

  it('offers a new link when this one was already used', async () => {
    mockPost('reset-password', () => HttpResponse.text("This link doesn't work anymore.", { status: 400 }))
    open(LINK)

    await savePassword()

    await userEvent.click(await screen.findByRole('link', { name: 'Get a new link' }))
    expect(await screen.findByRole('heading', { name: 'Forgot your password?' })).toBeInTheDocument()
  })

  it('offers a new link at once when the address is incomplete', async () => {
    open('/reset-password')

    expect(await screen.findByRole('link', { name: 'Get a new link' })).toBeInTheDocument()
    expect(screen.queryByLabelText('New password')).not.toBeInTheDocument()
  })

  it('keeps the form when the server is down', async () => {
    mockPost('reset-password', () => HttpResponse.error())
    open(LINK)

    await savePassword()

    expect(await screen.findByRole('alert')).toHaveTextContent("Can't reach the server")
    expect(screen.getByLabelText('New password')).toHaveValue('N3w-password!')
  })
})

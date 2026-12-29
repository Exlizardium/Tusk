import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { MemoryRouter, Route, Routes } from 'react-router'
import { describe, expect, it } from 'vitest'
import { currentUserQuery } from '../api/auth'
import { RoleType } from '../api/enums'
import { renderWithQueryClient } from '../test/render'
import { API, server } from '../test/server'
import RegisterPage from './RegisterPage'

const user = { id: 'u1', fullName: 'Ann Lee', email: 'ann@x.test', role: RoleType.Customer }

function renderRegisterPage() {
  return renderWithQueryClient(
    <MemoryRouter initialEntries={['/register']}>
      <Routes>
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/projects" element={<p>Projects page</p>} />
      </Routes>
    </MemoryRouter>,
  )
}

function mockPost(path: string, respond: () => Response) {
  const bodies: unknown[] = []
  server.use(
    http.post(`${API}${path}`, async ({ request }) => {
      bodies.push(await request.json())
      return respond()
    }),
  )
  return bodies
}

const mockRegister = (respond: () => Response = () => HttpResponse.text('Registered successfully.')) =>
  mockPost('/api/auth/register', respond)

const mockLogin = (
  respond: () => Response = () => HttpResponse.json({ token: 't', expiration: '2030-01-01T00:00:00Z' }),
) => mockPost('/api/auth/login', respond)

async function submitForm({
  password = 'Passw0rd!',
  confirmPassword = password,
}: { password?: string; confirmPassword?: string } = {}) {
  await userEvent.type(screen.getByLabelText('First name'), 'Ann')
  await userEvent.type(screen.getByLabelText('Last name'), 'Lee')
  await userEvent.type(screen.getByLabelText('Email'), 'ann@x.test')
  await userEvent.type(screen.getByLabelText('Password'), password)
  await userEvent.type(screen.getByLabelText('Confirm password'), confirmPassword)
  await userEvent.click(screen.getByRole('button', { name: 'Register' }))
}

describe('RegisterPage', () => {
  it('registers, logs the user in and goes to the projects page', async () => {
    const registrations = mockRegister()
    const logins = mockLogin()
    server.use(http.get(`${API}/api/auth/me`, () => HttpResponse.json(user)))
    const { client } = renderRegisterPage()

    await submitForm()

    expect(await screen.findByText('Projects page')).toBeInTheDocument()
    expect(registrations).toEqual([
      { firstName: 'Ann', lastName: 'Lee', email: 'ann@x.test', password: 'Passw0rd!' },
    ])
    expect(logins).toEqual([{ email: 'ann@x.test', password: 'Passw0rd!' }])
    expect(client.getQueryData(currentUserQuery.queryKey)).toEqual(user)
  })

  it('shows the password rules only after the API rejects the password', async () => {
    mockRegister(() =>
      HttpResponse.json(
        [
          { code: 'PasswordTooShort', description: 'Passwords must be at least 6 characters.' },
          { code: 'PasswordRequiresUpper', description: "Passwords must have at least one uppercase ('A'-'Z')." },
        ],
        { status: 400 },
      ),
    )
    renderRegisterPage()
    expect(screen.queryByText(/at least 6 characters/)).not.toBeInTheDocument()

    await submitForm({ password: 'abc' })

    expect(await screen.findByText(/^Use at least 6 characters, with an uppercase letter/)).toBeInTheDocument()
    expect(screen.getByLabelText('Password')).toBeInvalid()
    expect(screen.getByLabelText('Password')).toHaveFocus()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('shows validation errors from the API on their fields', async () => {
    mockRegister(() =>
      HttpResponse.json(
        {
          title: 'One or more validation errors occurred.',
          status: 400,
          errors: { Email: ["That doesn't look like a valid email."] },
        },
        { status: 400 },
      ),
    )
    renderRegisterPage()

    await submitForm()

    expect(await screen.findByText("That doesn't look like a valid email.")).toBeInTheDocument()
    expect(screen.getByLabelText('Email')).toBeInvalid()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('shows errors that belong to no field above the form', async () => {
    mockRegister(() => HttpResponse.text("There's already an account with this email. Try logging in instead.", { status: 400 }))
    renderRegisterPage()

    await submitForm()

    expect(await screen.findByRole('alert')).toHaveTextContent("There's already an account with this email. Try logging in instead.")
    expect(screen.getByRole('button', { name: 'Register' })).toBeEnabled()
  })

  it('does not send the form when the passwords differ', async () => {
    const registrations = mockRegister()
    renderRegisterPage()

    await submitForm({ confirmPassword: 'Different1!' })

    expect(await screen.findByText("The passwords don't match.")).toBeInTheDocument()
    expect(registrations).toEqual([])
  })

  it('requires every field', async () => {
    const registrations = mockRegister()
    renderRegisterPage()

    await userEvent.click(screen.getByRole('button', { name: 'Register' }))

    expect(await screen.findByText('Enter your first name.')).toBeInTheDocument()
    expect(screen.getByText('Enter your last name.')).toBeInTheDocument()
    expect(screen.getByText('Enter your email.')).toBeInTheDocument()
    expect(screen.getByText('Enter a password.')).toBeInTheDocument()
    expect(screen.getByText('Enter the password again.')).toBeInTheDocument()
    expect(registrations).toEqual([])
  })

  it('says the account exists when only the automatic login fails', async () => {
    mockRegister()
    mockLogin(() => new HttpResponse(null, { status: 503 }))
    renderRegisterPage()

    await submitForm()

    expect(await screen.findByRole('alert')).toHaveTextContent('Your account was created')
    expect(screen.getByRole('link', { name: 'Log in' })).toHaveAttribute('href', '/login')
    expect(screen.queryByRole('button', { name: 'Register' })).not.toBeInTheDocument()
  })
})

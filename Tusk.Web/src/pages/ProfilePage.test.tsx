import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { describe, expect, it } from 'vitest'
import { RoleType } from '../api/enums'
import type { UpdateNameDto } from '../api/types'
import { createRoutes } from '../router'
import { createTestQueryClient, renderWithQueryClient } from '../test/render'
import { API, server } from '../test/server'

const LINK = '/confirm-new-email#userId=u1&token=ab%2Bc%3D%3D&email=ann%2Bnew%40x.test'

function open(path = '/profile', loggedIn = true) {
  const store = { profile: { firstName: 'Ann', lastName: 'Lee', email: 'ann@x.test' }, loggedIn }
  server.use(
    http.get(`${API}/api/auth/me`, () => {
      const { firstName, lastName, email } = store.profile
      return store.loggedIn
        ? HttpResponse.json({ id: 'u1', fullName: `${firstName} ${lastName}`, email, role: RoleType.Customer })
        : new HttpResponse(null, { status: 401 })
    }),
    http.get(`${API}/api/profile`, () => HttpResponse.json(store.profile)),
    http.put(`${API}/api/profile/name`, async ({ request }) => {
      Object.assign(store.profile, (await request.json()) as UpdateNameDto)
      return HttpResponse.json(store.profile)
    }),
  )
  const client = createTestQueryClient()
  const router = createMemoryRouter(createRoutes(client), { initialEntries: [path] })
  renderWithQueryClient(<RouterProvider router={router} />, client)
  return store
}

function mock(method: 'put' | 'post', path: string, respond: () => Response) {
  const bodies: unknown[] = []
  server.use(
    http[method](`${API}/api/${path}`, async ({ request }) => {
      bodies.push(await request.json())
      return respond()
    }),
  )
  return bodies
}

const noContent = () => new HttpResponse(null, { status: 204 })
const fieldError = (field: string, message: string) => () =>
  HttpResponse.json({ title: 'Invalid', status: 400, errors: { [field]: [message] } }, { status: 400 })

const section = async (name: string) => within(await screen.findByRole('region', { name }))

async function changeEmail() {
  const email = await section('Email')
  await userEvent.type(email.getByLabelText('New email'), 'new@x.test')
  await userEvent.type(email.getByLabelText('Current password'), 'Passw0rd!')
  await userEvent.click(email.getByRole('button', { name: 'Change email' }))
  return email
}

async function changePassword() {
  const password = await section('Password')
  await userEvent.type(password.getByLabelText('Current password'), 'Passw0rd!')
  await userEvent.type(password.getByLabelText('New password'), 'N3w-password!')
  await userEvent.type(password.getByLabelText('Confirm password'), 'N3w-password!')
  await userEvent.click(password.getByRole('button', { name: 'Change password' }))
  return password
}

describe('ProfilePage', () => {
  it('opens from the top bar and changes the name there too', async () => {
    open('/my-tickets')
    server.use(
      http.get(`${API}/api/tickets/mine`, () =>
        HttpResponse.json({ items: [], page: 1, pageSize: 20, totalCount: 0, totalPages: 0 }),
      ),
    )
    await userEvent.click(await screen.findByRole('link', { name: 'Ann Lee' }))

    const name = await section('Name')
    expect(name.getByLabelText('First name')).toHaveValue('Ann')
    await userEvent.clear(name.getByLabelText('Last name'))
    await userEvent.type(name.getByLabelText('Last name'), 'Hill')
    await userEvent.click(name.getByRole('button', { name: 'Save name' }))

    expect(await name.findByRole('alert')).toHaveTextContent('Your name is saved.')
    expect(await screen.findByRole('link', { name: 'Ann Hill' })).toBeInTheDocument()

    await userEvent.type(name.getByLabelText('Last name'), 's')
    expect(name.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('needs both names', async () => {
    open()
    const name = await section('Name')

    await userEvent.clear(name.getByLabelText('First name'))
    await userEvent.click(name.getByRole('button', { name: 'Save name' }))

    expect(await name.findByText('Enter your first name.')).toBeInTheDocument()
  })

  it('sends a link to a new email and keeps showing the old one', async () => {
    const bodies = mock('post', 'profile/email', noContent)
    open()

    const email = await changeEmail()

    expect(await email.findByRole('alert')).toHaveTextContent('We sent a link to new@x.test.')
    expect(email.getByText('ann@x.test')).toBeInTheDocument()
    expect(email.getByLabelText('Current password')).toHaveValue('')
    expect(bodies).toEqual([{ email: 'new@x.test', currentPassword: 'Passw0rd!' }])
  })

  it.each([
    ['Email', "There's already an account with this email.", 'New email'],
    ['CurrentPassword', "That password isn't right.", 'Current password'],
  ])('shows a problem with %s on its field', async (field, message, label) => {
    mock('post', 'profile/email', fieldError(field, message))
    open()

    const email = await changeEmail()

    expect(await email.findByText(message)).toBeInTheDocument()
    expect(email.getByLabelText(label)).toBeInvalid()
  })

  it('changes the password and stays logged in', async () => {
    const bodies = mock('put', 'profile/password', () => HttpResponse.json({ token: 't', expiration: '2030-01-01T00:00:00Z' }))
    open()

    const password = await changePassword()

    expect(await password.findByRole('alert')).toHaveTextContent('Your password is changed.')
    expect(password.getByLabelText('New password')).toHaveValue('')
    expect(bodies).toEqual([{ currentPassword: 'Passw0rd!', newPassword: 'N3w-password!' }])
  })

  it('shows a wrong current password and a weak new one on their fields', async () => {
    mock('put', 'profile/password', fieldError('CurrentPassword', "That password isn't right."))
    open()
    const password = await changePassword()
    expect(await password.findByText("That password isn't right.")).toBeInTheDocument()

    mock('put', 'profile/password', () =>
      HttpResponse.json([{ code: 'PasswordTooShort', description: 'Too short.' }], { status: 400 }),
    )
    await userEvent.click(password.getByRole('button', { name: 'Change password' }))
    expect(await password.findByText(/^Use at least 6 characters/)).toBeInTheDocument()
  })

  it('shows when there were too many wrong passwords', async () => {
    mock('put', 'profile/password', () => HttpResponse.text('Too many failed attempts.', { status: 423 }))
    open()

    const password = await changePassword()

    expect(await password.findByRole('alert')).toHaveTextContent('Too many failed attempts.')
  })
})

describe('ConfirmNewEmailPage', () => {
  it('confirms the new email and leads to the profile, which shows it', async () => {
    const store = open(LINK)
    const bodies = mock('post', 'auth/confirm-new-email', () => {
      store.profile.email = 'ann+new@x.test'
      return noContent()
    })

    expect(await screen.findByRole('alert')).toHaveTextContent('Your email is now ann+new@x.test.')
    expect(bodies).toEqual([{ userId: 'u1', email: 'ann+new@x.test', token: 'ab+c==' }])
    await userEvent.click(screen.getByRole('link', { name: 'Go to your profile' }))
    expect(await (await section('Email')).findByText('ann+new@x.test')).toBeInTheDocument()
  })

  it('leads to login when nobody is logged in here', async () => {
    mock('post', 'auth/confirm-new-email', noContent)
    open(LINK, false)

    await userEvent.click(await screen.findByRole('link', { name: 'Go to your profile' }))

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument()
  })

  it('says when the link does not work', async () => {
    mock('post', 'auth/confirm-new-email', () => HttpResponse.text('Used.', { status: 400 }))
    open(LINK)

    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('already used or has expired'))
  })
})

import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ColorMode, ColorTheme, RoleType, colorModeValues, colorThemeValues, labelColorValues } from '../api/enums'
import type { UpdateAppearanceDto } from '../api/types'
import { readDeviceAppearance, saveDeviceAppearance } from '../appearance'
import { createRoutes } from '../router'
import { createTestQueryClient, renderWithQueryClient } from '../test/render'
import { API, server } from '../test/server'
import { colorSchemes, createAppTheme } from '../theme'
import AppTheme from './AppTheme'

const { CaveWall, MammothFur, Pitfire } = ColorTheme
const { Automatic, Light, Dark } = ColorMode

function rgb(hex: string) {
  const [r, g, b] = hex.match(/\w\w/g)!.map((part) => parseInt(part, 16))
  return `rgb(${r}, ${g}, ${b})`
}

const background = () => getComputedStyle(document.body).backgroundColor

const expectBackground = (theme: ColorTheme, mode: 'light' | 'dark') =>
  waitFor(() => expect(background()).toBe(rgb(colorSchemes[theme][mode].background)))

function mockDevice(prefersDark: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: prefersDark && query.includes('prefers-color-scheme: dark'),
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
}

function open(path: string, account: UpdateAppearanceDto | null) {
  const session = { account }
  const user = { id: 'u1', fullName: 'Ann Lee', email: 'ann@x.test', role: RoleType.Customer }
  server.use(
    http.get(`${API}/api/auth/me`, () =>
      session.account ? HttpResponse.json({ ...user, ...session.account }) : new HttpResponse(null, { status: 401 }),
    ),
    http.post(`${API}/api/auth/logout`, () => {
      session.account = null
      return new HttpResponse(null, { status: 204 })
    }),
    http.get(`${API}/api/profile`, () =>
      HttpResponse.json({ firstName: 'Ann', lastName: 'Lee', email: 'ann@x.test' }),
    ),
  )
  const client = createTestQueryClient()
  const router = createMemoryRouter(createRoutes(client), { initialEntries: [path] })
  renderWithQueryClient(
    <AppTheme>
      <RouterProvider router={router} />
    </AppTheme>,
    client,
  )
}

function mockSave(status = 204) {
  const bodies: unknown[] = []
  server.use(
    http.put(`${API}/api/profile/appearance`, async ({ request }) => {
      bodies.push(await request.json())
      return status === 204 ? new HttpResponse(null, { status }) : new HttpResponse('Something broke.', { status })
    }),
  )
  return bodies
}

const settings = async () => within(await screen.findByRole('region', { name: 'Appearance' }))

beforeEach(() => {
  localStorage.clear()
  mockDevice(false)
})

afterEach(() => vi.unstubAllGlobals())

describe('AppTheme', () => {
  it.each([
    [false, 'light'],
    [true, 'dark'],
  ] as const)('is Cave wall on a new device, and follows its dark setting (%s)', async (prefersDark, mode) => {
    mockDevice(prefersDark)
    open('/login', null)

    expect(await screen.findByRole('button', { name: 'Log in' })).toBeInTheDocument()
    await expectBackground(CaveWall, mode)
  })

  it('uses the choice saved with the account, not the one from this device', async () => {
    mockDevice(true)
    saveDeviceAppearance({ colorTheme: MammothFur, colorMode: Dark })
    open('/profile', { colorTheme: Pitfire, colorMode: Light })

    await settings()
    await expectBackground(Pitfire, 'light')
    expect(readDeviceAppearance()).toEqual({ colorTheme: Pitfire, colorMode: Light })
  })

  it('keeps the last look on the login page after logging out', async () => {
    open('/profile', { colorTheme: Pitfire, colorMode: Dark })
    await settings()

    await userEvent.click(screen.getByRole('button', { name: 'Log out' }))

    expect(await screen.findByRole('button', { name: 'Log in' })).toBeInTheDocument()
    await expectBackground(Pitfire, 'dark')
  })

  it.each(['not json', 'null', '{"colorTheme":9,"colorMode":"dark"}'])(
    'ignores a broken saved choice: %s',
    async (saved) => {
      localStorage.setItem('tusk.appearance', saved)

      expect(readDeviceAppearance()).toEqual({ colorTheme: CaveWall, colorMode: Automatic })
    },
  )
})

describe('Appearance on the profile page', () => {
  it('changes the look at once and saves it with the account', async () => {
    const bodies = mockSave()
    open('/profile', { colorTheme: CaveWall, colorMode: Automatic })
    const appearance = await settings()
    expect(appearance.getByRole('radio', { name: 'Cave wall' })).toBeChecked()
    expect(appearance.getByRole('radio', { name: 'Automatic' })).toBeChecked()

    await userEvent.click(appearance.getByRole('radio', { name: 'Mammoth fur' }))
    await userEvent.click(appearance.getByRole('radio', { name: 'Dark' }))

    await expectBackground(MammothFur, 'dark')
    expect(appearance.getByRole('radio', { name: 'Mammoth fur' })).toBeChecked()
    expect(appearance.getByRole('radio', { name: 'Dark' })).toBeChecked()
    await waitFor(() =>
      expect(bodies).toEqual([
        { colorTheme: MammothFur, colorMode: Automatic },
        { colorTheme: MammothFur, colorMode: Dark },
      ]),
    )
    expect(readDeviceAppearance()).toEqual({ colorTheme: MammothFur, colorMode: Dark })
  })

  it('goes back to the old look when saving fails', async () => {
    mockSave(500)
    open('/profile', { colorTheme: CaveWall, colorMode: Light })
    const appearance = await settings()

    await userEvent.click(appearance.getByRole('radio', { name: 'Pitfire' }))

    expect(await appearance.findByRole('alert')).toBeInTheDocument()
    expect(appearance.getByRole('radio', { name: 'Cave wall' })).toBeChecked()
    await expectBackground(CaveWall, 'light')
  })
})

describe('contrast', () => {
  const cases = colorThemeValues.flatMap((theme) => (['light', 'dark'] as const).map((mode) => [theme, mode] as const))

  it.each(cases)('is readable everywhere in theme %s, %s', (theme, mode) => {
    const colors = colorSchemes[theme][mode]
    const { palette } = createAppTheme(theme, mode)
    const pairs = [
      [colors.text, colors.background],
      [colors.text, colors.panel],
      [colors.text, colors.ownMessage],
      [colors.mutedText, colors.background],
      [colors.mutedText, colors.panel],
      [colors.link, colors.background],
      [colors.link, colors.panel],
      [colors.accent, colors.panel],
      [colors.accentText, colors.accent],
      [colors.barText, colors.bar],
      [colors.barText, colors.barActive],
      [palette.error.main, colors.panel],
      ...labelColorValues.map((color) => ['#ffffff', palette.label[color]]),
    ]

    expect(pairs.filter(([text, behind]) => contrast(text, behind) < 4.5)).toEqual([])
  })

  it('has a label for every choice', () => {
    expect(colorThemeValues).toEqual([CaveWall, MammothFur, Pitfire])
    expect(colorModeValues).toEqual([Automatic, Light, Dark])
  })
})

function luminance(hex: string) {
  const [r, g, b] = hex
    .match(/\w\w/g)!
    .map((part) => parseInt(part, 16) / 255)
    .map((value) => (value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(first: string, second: string) {
  const [low, high] = [luminance(first), luminance(second)].sort((a, b) => a - b)
  return (high + 0.05) / (low + 0.05)
}

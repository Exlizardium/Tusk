import { describe, expect, it } from 'vitest'
import { loginPath, readReturnTo } from './returnTo'

const read = (value: string) => readReturnTo(new URLSearchParams({ returnTo: value }))

describe('readReturnTo', () => {
  it.each(['/my-tickets', '/projects/7/tickets?page=2&status=1', '/projects/7/tickets/3#comment-4'])(
    'accepts the in-app path %s',
    (path) => {
      expect(read(path)).toBe(path)
    },
  )

  it.each([
    'https://evil.example',
    '//evil.example',
    '/\\evil.example',
    '/\t/evil.example',
    '/.//evil.example',
    'javascript:alert(1)',
    'evil.example',
    '',
  ])('falls back to projects for %j', (value) => {
    expect(read(value)).toBe('/projects')
  })

  it('falls back to projects when there is no return address', () => {
    expect(readReturnTo(new URLSearchParams())).toBe('/projects')
  })
})

describe('loginPath', () => {
  it('round-trips the page the user was on', () => {
    const url = new URL(loginPath('/projects/7/tickets?page=2&status=1'), 'http://localhost')

    expect(url.pathname).toBe('/login')
    expect(readReturnTo(url.searchParams)).toBe('/projects/7/tickets?page=2&status=1')
  })

  it('leaves out the default page', () => {
    expect(loginPath('/projects')).toBe('/login')
  })
})

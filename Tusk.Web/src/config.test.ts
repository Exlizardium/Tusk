import { afterEach, describe, expect, it, vi } from 'vitest'

async function loadConfig() {
  vi.resetModules()
  return import('./config')
}

describe('config', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('removes trailing slashes from VITE_API_URL', async () => {
    vi.stubEnv('VITE_API_URL', 'http://localhost:5054//')

    const { API_URL } = await loadConfig()

    expect(API_URL).toBe('http://localhost:5054')
  })

  it('uses the address the app is served from when VITE_API_URL is /', async () => {
    vi.stubEnv('VITE_API_URL', '/')

    const { API_URL } = await loadConfig()

    expect(API_URL).toBe('')
  })

  it('throws when VITE_API_URL is missing', async () => {
    vi.stubEnv('VITE_API_URL', '')

    await expect(loadConfig()).rejects.toThrow('VITE_API_URL is not set')
  })
})

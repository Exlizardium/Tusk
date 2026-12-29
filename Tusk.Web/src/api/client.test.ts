import { http, HttpResponse } from 'msw'
import { describe, expect, it, vi } from 'vitest'
import { API, server } from '../test/server'
import { ApiError } from './ApiError'
import { api } from './client'

async function catchApiError(promise: Promise<unknown>): Promise<ApiError> {
  const error = await promise.then(
    () => {
      throw new Error('Expected the request to fail')
    },
    (e: unknown) => e,
  )
  expect(error).toBeInstanceOf(ApiError)
  return error as ApiError
}

describe('api client: successful requests', () => {
  it('sends GET to the configured API URL and returns parsed JSON', async () => {
    let url: string | undefined
    server.use(
      http.get(`${API}/api/projects`, ({ request }) => {
        url = request.url
        return HttpResponse.json({ items: [1, 2] })
      }),
    )

    const result = await api.get<{ items: number[] }>('/api/projects')

    expect(result).toEqual({ items: [1, 2] })
    expect(url).toBe(`${API}/api/projects`)
  })

  it('sends the auth cookie by passing credentials: include to fetch', async () => {
    server.use(http.get(`${API}/api/auth/me`, () => HttpResponse.json({})))
    const fetchSpy = vi.spyOn(globalThis, 'fetch')

    await api.get('/api/auth/me')

    expect(fetchSpy).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ credentials: 'include' }))
    fetchSpy.mockRestore()
  })

  it('sends a JSON body with a JSON content type on POST', async () => {
    let contentType: string | null = null
    let received: unknown
    server.use(
      http.post(`${API}/api/projects`, async ({ request }) => {
        contentType = request.headers.get('Content-Type')
        received = await request.json()
        return HttpResponse.json({ id: 7 }, { status: 201 })
      }),
    )

    const result = await api.post<{ id: number }>('/api/projects', { name: 'Tusk' })

    expect(result).toEqual({ id: 7 })
    expect(contentType).toBe('application/json')
    expect(received).toEqual({ name: 'Tusk' })
  })

  it('sends no content type when there is no body', async () => {
    let contentType: string | null = 'unset'
    server.use(
      http.get(`${API}/api/auth/me`, ({ request }) => {
        contentType = request.headers.get('Content-Type')
        return HttpResponse.json({})
      }),
    )

    await api.get('/api/auth/me')

    expect(contentType).toBeNull()
  })

  it('returns undefined for 204 No Content', async () => {
    server.use(http.delete(`${API}/api/projects/1`, () => new HttpResponse(null, { status: 204 })))

    await expect(api.delete('/api/projects/1')).resolves.toBeUndefined()
  })
})

describe('api client: error shapes', () => {
  it('uses a plain-text body as the message', async () => {
    server.use(
      http.put(`${API}/api/projects/1/tickets/2/assign`, () =>
        HttpResponse.text('Assignee not found', { status: 400 }),
      ),
    )

    const error = await catchApiError(api.put('/api/projects/1/tickets/2/assign', { assignedToId: 'x' }))

    expect(error.status).toBe(400)
    expect(error.message).toBe('Assignee not found')
    expect(error.fieldErrors).toBeUndefined()
  })

  it('joins Identity error descriptions into the message', async () => {
    const identityErrors = [
      { code: 'PasswordTooShort', description: 'Passwords must be at least 6 characters.' },
      { code: 'PasswordRequiresDigit', description: "Passwords must have at least one digit ('0'-'9')." },
    ]
    server.use(http.post(`${API}/api/auth/register`, () => HttpResponse.json(identityErrors, { status: 400 })))

    const error = await catchApiError(api.post('/api/auth/register', {}))

    expect(error.message).toBe(
      "Passwords must be at least 6 characters. Passwords must have at least one digit ('0'-'9').",
    )
    expect(error.body).toEqual(identityErrors)
    expect(error.fieldErrors).toEqual({ password: identityErrors.map((e) => e.description) })
  })

  it('does not assign other Identity errors to the password field', async () => {
    const identityErrors = [{ code: 'InvalidUserName', description: "Username 'a!b' is invalid." }]
    server.use(http.post(`${API}/api/auth/register`, () => HttpResponse.json(identityErrors, { status: 400 })))

    const error = await catchApiError(api.post('/api/auth/register', {}))

    expect(error.message).toBe("Username 'a!b' is invalid.")
    expect(error.fieldErrors).toBeUndefined()
  })

  it('maps ValidationProblemDetails to camelCase field errors', async () => {
    server.use(
      http.post(`${API}/api/projects/1/tickets`, () =>
        HttpResponse.json(
          {
            title: 'One or more validation errors occurred.',
            status: 400,
            errors: {
              Title: ['The Title field is required.'],
              Priority: ['The Priority field is required.'],
              '$.priority': ['The JSON value could not be converted.'],
              'Address.StreetName': ['Too long.'],
            },
          },
          { status: 400, headers: { 'Content-Type': 'application/problem+json' } },
        ),
      ),
    )

    const error = await catchApiError(api.post('/api/projects/1/tickets', {}))

    expect(error.message).toBe('One or more validation errors occurred.')
    expect(error.fieldErrors).toEqual({
      title: ['The Title field is required.'],
      priority: ['The Priority field is required.', 'The JSON value could not be converted.'],
      'address.streetName': ['Too long.'],
    })
  })

  it('uses the ProblemDetails title as the message', async () => {
    server.use(
      http.post(`${API}/api/projects`, () =>
        HttpResponse.json(
          { status: 409, title: 'A resource with the same identifying value already exists.' },
          { status: 409, headers: { 'Content-Type': 'application/problem+json' } },
        ),
      ),
    )

    const error = await catchApiError(api.post('/api/projects', { name: 'Taken' }))

    expect(error.status).toBe(409)
    expect(error.message).toBe('A resource with the same identifying value already exists.')
  })

  it('keeps the current entity from a stale-version 409 in the body', async () => {
    const current = { id: 2, title: 'Changed by someone else', status: 1, version: 4 }
    server.use(
      http.put(`${API}/api/projects/1/tickets/2/content`, () => HttpResponse.json(current, { status: 409 })),
    )

    const error = await catchApiError(api.put('/api/projects/1/tickets/2/content', { version: 3 }))

    expect(error.status).toBe(409)
    expect(error.body).toEqual(current)
    expect(error.message).toBe('This was changed by someone else. Reload it and try again.')
  })

  it.each([
    [401, 'Your session has expired. Please log in again.'],
    [403, "You don't have permission to do that."],
    [503, 'The request failed (503).'],
  ])('uses a fallback message for an empty %i response', async (status, message) => {
    server.use(http.get(`${API}/api/projects`, () => new HttpResponse(null, { status })))

    const error = await catchApiError(api.get('/api/projects'))

    expect(error.status).toBe(status)
    expect(error.message).toBe(message)
    expect(error.body).toBeUndefined()
  })
})

describe('api client: failures before a response', () => {
  it('turns a network failure into an ApiError with status 0', async () => {
    server.use(http.get(`${API}/api/projects`, () => HttpResponse.error()))

    const error = await catchApiError(api.get('/api/projects'))

    expect(error.status).toBe(0)
    expect(error.message).toBe("Can't reach the server. Check your connection and try again.")
    expect(error.cause).toBeInstanceOf(TypeError)
  })

  it('rethrows an aborted request instead of reporting it as a network failure', async () => {
    server.use(http.get(`${API}/api/projects`, () => HttpResponse.json({})))
    const controller = new AbortController()
    controller.abort()

    const error = await api.get('/api/projects', { signal: controller.signal }).catch((e: unknown) => e)

    expect(error).not.toBeInstanceOf(ApiError)
    expect((error as Error).name).toBe('AbortError')
  })
})

import { API_URL } from '../config'
import { ApiError, type FieldErrors } from './ApiError'

type Method = 'GET' | 'POST' | 'PUT' | 'DELETE'

type ApiPath = `/${string}`

export interface RequestOptions {
  signal?: AbortSignal
}

const fallbackMessages: Record<number, string> = {
  0: "Can't reach the server. Check your connection and try again.",
  400: 'The request was not valid.',
  401: 'Your session has expired. Please log in again.',
  403: "You don't have permission to do that.",
  404: 'Not found.',
  413: 'That file is too big. Use files up to 10 MB.',
  409: 'This was changed by someone else. Reload it and try again.',
  423: 'Your account is locked. Try again later.',
}

async function request<T>(method: Method, path: ApiPath, body: unknown, options: RequestOptions = {}): Promise<T> {
  const isJson = body !== undefined && !(body instanceof FormData)
  let response: Response
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      credentials: 'include',
      headers: isJson ? { 'Content-Type': 'application/json' } : undefined,
      body: isJson ? JSON.stringify(body) : (body as FormData | undefined),
      signal: options.signal,
    })
  } catch (cause) {
    if (options.signal?.aborted) throw cause
    throw new ApiError(0, fallbackMessages[0], { cause })
  }

  const data = await readBody(response)
  if (!response.ok) throw toApiError(response.status, data)
  return data as T
}

async function readBody(response: Response): Promise<unknown> {
  const text = await response.text()
  if (text === '') return undefined
  if (!response.headers.get('Content-Type')?.includes('json')) return text
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}

function toApiError(status: number, body: unknown): ApiError {
  const fallback = fallbackMessages[status] ?? `The request failed (${status}).`

  if (typeof body === 'string' && body.trim() !== '') {
    return new ApiError(status, body, { body })
  }

  if (Array.isArray(body)) {
    const descriptions = body
      .map((item) => (isRecord(item) && typeof item.description === 'string' ? item.description : null))
      .filter((description) => description !== null)
    return new ApiError(status, descriptions.length > 0 ? descriptions.join(' ') : fallback, {
      body,
      fieldErrors: toPasswordErrors(body),
    })
  }

  if (isProblemDetails(body, status)) {
    const fieldErrors = isRecord(body.errors) ? toFieldErrors(body.errors) : undefined
    return new ApiError(status, body.title, { body, fieldErrors })
  }

  return new ApiError(status, fallback, { body })
}

function toPasswordErrors(identityErrors: unknown[]): FieldErrors | undefined {
  const password = identityErrors
    .filter(isRecord)
    .filter(({ code }) => typeof code === 'string' && code.startsWith('Password'))
    .map(({ description }) => description)
    .filter((description) => typeof description === 'string')
  return password.length > 0 ? { password } : undefined
}

function toFieldErrors(errors: Record<string, unknown>): FieldErrors {
  const result: FieldErrors = {}
  for (const [key, messages] of Object.entries(errors)) {
    if (!Array.isArray(messages)) continue
    const field = toFieldName(key)
    result[field] = [...(result[field] ?? []), ...messages.filter((m) => typeof m === 'string')]
  }
  return result
}

function toFieldName(key: string): string {
  return key
    .replace(/^\$\.?/, '')
    .split('.')
    .map((segment) => segment.charAt(0).toLowerCase() + segment.slice(1))
    .join('.')
}

function isProblemDetails(body: unknown, status: number): body is Record<string, unknown> & { title: string } {
  return isRecord(body) && body.status === status && typeof body.title === 'string' && body.title !== ''
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export const api = {
  get: <T>(path: ApiPath, options?: RequestOptions) => request<T>('GET', path, undefined, options),
  post: <T = void>(path: ApiPath, body?: unknown, options?: RequestOptions) => request<T>('POST', path, body, options),
  put: <T = void>(path: ApiPath, body?: unknown, options?: RequestOptions) => request<T>('PUT', path, body, options),
  delete: <T = void>(path: ApiPath, options?: RequestOptions) => request<T>('DELETE', path, undefined, options),
}

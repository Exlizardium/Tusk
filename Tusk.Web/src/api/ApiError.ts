export type FieldErrors = Record<string, string[]>

interface ApiErrorOptions {
  body?: unknown
  fieldErrors?: FieldErrors
  cause?: unknown
}

export class ApiError extends Error {
  readonly status: number
  readonly body: unknown
  readonly fieldErrors?: FieldErrors

  constructor(status: number, message: string, options: ApiErrorOptions = {}) {
    super(message, { cause: options.cause })
    this.name = 'ApiError'
    this.status = status
    this.body = options.body
    this.fieldErrors = options.fieldErrors
  }
}

export function isUnauthorized(error: unknown): boolean {
  return error instanceof ApiError && error.status === 401
}

export function isMissing(error: unknown): boolean {
  return error instanceof ApiError && [400, 404].includes(error.status)
}

export function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Something went wrong. Please try again.'
}

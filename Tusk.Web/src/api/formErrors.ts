import type { FieldValues, Path, UseFormSetError } from 'react-hook-form'
import { ApiError, errorMessage } from './ApiError'

export function showApiError<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: readonly Path<T>[],
): void {
  const fieldErrors = error instanceof ApiError ? error.fieldErrors : undefined
  const invalidFields = fields.filter((field) => fieldErrors?.[field]?.length)

  if (invalidFields.length === 0) {
    setError('root', { message: errorMessage(error) })
    return
  }

  invalidFields.forEach((field, index) =>
    setError(field, { type: 'server', message: fieldErrors?.[field].join(' ') }, { shouldFocus: index === 0 }),
  )
}

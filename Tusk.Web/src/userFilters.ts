import { roleValues, type RoleType } from './api/enums'

export interface UserFilterValues {
  search: string
  role?: RoleType
}

export function readUserFilters(search: URLSearchParams): UserFilterValues {
  return {
    search: search.get('search') ?? '',
    role: roleValues.find((role) => String(role) === search.get('role')),
  }
}

export function withUserFilter(search: URLSearchParams, name: keyof UserFilterValues, value: string): URLSearchParams {
  const next = new URLSearchParams(search)
  next.delete('page')
  if (value === '') next.delete(name)
  else next.set(name, value)
  return next
}

import { queryOptions } from '@tanstack/react-query'
import { api } from './client'
import type { AssignableUserDto } from './types'

export const assignableUsersQuery = () =>
  queryOptions({
    queryKey: ['users', 'assignable'],
    queryFn: ({ signal }) => api.get<AssignableUserDto[]>('/api/users/assignable', { signal }),
  })

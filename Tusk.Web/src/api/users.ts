import { keepPreviousData, queryOptions, useMutation, useQueryClient } from '@tanstack/react-query'
import type { UserFilterValues } from '../userFilters'
import { currentUserQuery } from './auth'
import { api } from './client'
import type { RoleType } from './enums'
import type { AssignableUserDto, PagedResultDto, SetUserRoleDto, UserWithRoleDto } from './types'

const PAGE_SIZE = 20

export const assignableUsersQuery = () =>
  queryOptions({
    queryKey: ['users', 'assignable'],
    queryFn: ({ signal }) => api.get<AssignableUserDto[]>('/api/users/assignable', { signal }),
  })

type UserListParams = UserFilterValues & { page: number }

function toQueryString({ page, search, role }: UserListParams): string {
  const params = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) })
  if (search) params.set('search', search)
  if (role !== undefined) params.set('role', String(role))
  return params.toString()
}

export const usersQuery = (params: UserListParams) =>
  queryOptions({
    queryKey: ['users', 'list', params],
    queryFn: ({ signal }) =>
      api.get<PagedResultDto<UserWithRoleDto>>(`/api/admin/users-with-roles?${toQueryString(params)}`, { signal }),
    placeholderData: keepPreviousData,
  })

export function useSetUserRole(userId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (role: RoleType) =>
      api.put<UserWithRoleDto>(`/api/admin/users/${encodeURIComponent(userId)}/role`, { role } satisfies SetUserRoleDto),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: currentUserQuery.queryKey })
      void queryClient.invalidateQueries({ queryKey: ['tickets'] })
    },
    onSettled: () => void queryClient.invalidateQueries({ queryKey: ['users'] }),
  })
}

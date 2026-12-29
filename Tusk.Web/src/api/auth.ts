import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError, isUnauthorized } from './ApiError'
import { api } from './client'
import type { RoleType } from './enums'
import type { LoginDto, RegisterDto, UserWithRoleDto } from './types'

export const currentUserQuery = queryOptions({
  queryKey: ['auth', 'me'],
  queryFn: ({ signal }) => api.get<UserWithRoleDto>('/api/auth/me', { signal }),
})

export function useCurrentUser(): UserWithRoleDto | undefined {
  return useQuery(currentUserQuery).data
}

export function hasRole(user: UserWithRoleDto | undefined, minimum: RoleType): boolean {
  return user != null && user.role !== null && user.role >= minimum
}

export function useRegister() {
  return useMutation({
    mutationFn: (details: RegisterDto) => api.post('/api/auth/register', details),
  })
}

export function useLogin() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (credentials: LoginDto) => {
      await api.post('/api/auth/login', credentials)
      queryClient.removeQueries()
      try {
        return await queryClient.fetchQuery(currentUserQuery)
      } catch (error) {
        if (isUnauthorized(error)) {
          throw new ApiError(401, "Your browser didn't keep the login cookie. Allow cookies for this site and try again.", {
            cause: error,
          })
        }
        throw error
      }
    },
  })
}

export function useLogout() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () => api.post('/api/auth/logout'),
    onSuccess: () => queryClient.removeQueries(),
  })
}

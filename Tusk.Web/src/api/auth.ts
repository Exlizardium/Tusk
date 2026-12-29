import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query'
import { ApiError } from './ApiError'
import { api } from './client'
import type { LoginDto, RegisterDto, UserWithRoleDto } from './types'

export const currentUserQuery = queryOptions({
  queryKey: ['auth', 'me'],
  queryFn: ({ signal }) => api.get<UserWithRoleDto>('/api/auth/me', { signal }),
})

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
        if (error instanceof ApiError && error.status === 401) {
          throw new ApiError(401, "Your browser didn't keep the login cookie. Allow cookies for this site and try again.", {
            cause: error,
          })
        }
        throw error
      }
    },
  })
}

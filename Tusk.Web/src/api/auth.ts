import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError, isUnauthorized } from './ApiError'
import { api } from './client'
import type { RoleType } from './enums'
import type {
  ConfirmEmailDto,
  CurrentUserDto,
  ForgotPasswordDto,
  LoginDto,
  RegisterDto,
  ResendConfirmationDto,
  ResetPasswordDto,
  UserWithRoleDto,
} from './types'

export const currentUserQuery = queryOptions({
  queryKey: ['auth', 'me'],
  queryFn: ({ signal }) => api.get<CurrentUserDto>('/api/auth/me', { signal }),
})

export function useCurrentUser(): CurrentUserDto | undefined {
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

export const confirmEmailQuery = (link: ConfirmEmailDto) =>
  queryOptions({
    queryKey: ['auth', 'confirm-email', link],
    queryFn: async () => {
      await api.post('/api/auth/confirm-email', link)
      return true
    },
    staleTime: Infinity,
  })

export function useResendConfirmation() {
  return useMutation({
    mutationFn: (details: ResendConfirmationDto) => api.post('/api/auth/resend-confirmation', details),
  })
}

export function useForgotPassword() {
  return useMutation({
    mutationFn: (details: ForgotPasswordDto) => api.post('/api/auth/forgot-password', details),
  })
}

export function useResetPassword() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (details: ResetPasswordDto) => api.post('/api/auth/reset-password', details),
    onSuccess: () => queryClient.removeQueries({ queryKey: currentUserQuery.queryKey }),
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

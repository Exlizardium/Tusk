import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query'
import { toAppearance } from '../appearance'
import { currentUserQuery } from './auth'
import { api } from './client'
import type {
  ChangeEmailDto,
  ChangePasswordDto,
  ConfirmNewEmailDto,
  ProfileDto,
  UpdateAppearanceDto,
  UpdateNameDto,
} from './types'

export const profileQuery = queryOptions({
  queryKey: ['profile'],
  queryFn: ({ signal }) => api.get<ProfileDto>('/api/profile', { signal }),
})

export function useUpdateName() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (name: UpdateNameDto) => api.put<ProfileDto>('/api/profile/name', name),
    onSuccess: (profile) => {
      queryClient.setQueryData(profileQuery.queryKey, profile)
      void queryClient.invalidateQueries()
    },
  })
}

export function useUpdateAppearance() {
  const queryClient = useQueryClient()
  const apply = (appearance: UpdateAppearanceDto) =>
    queryClient.setQueryData(currentUserQuery.queryKey, (user) => user && { ...user, ...appearance })

  return useMutation({
    scope: { id: 'appearance' },
    mutationFn: (appearance: UpdateAppearanceDto) => api.put('/api/profile/appearance', appearance),
    onMutate: async (appearance) => {
      await queryClient.cancelQueries({ queryKey: currentUserQuery.queryKey })
      const previous = toAppearance(queryClient.getQueryData(currentUserQuery.queryKey))
      apply(appearance)
      return previous
    },
    onSuccess: (_, appearance) => apply(appearance),
    onError: (_, __, previous) => previous && apply(previous),
  })
}

export function useChangePassword() {
  return useMutation({
    mutationFn: (passwords: ChangePasswordDto) => api.put('/api/profile/password', passwords),
  })
}

export function useChangeEmail() {
  return useMutation({
    mutationFn: (details: ChangeEmailDto) => api.post('/api/profile/email', details),
  })
}

export const confirmNewEmailQuery = (link: ConfirmNewEmailDto) =>
  queryOptions({
    queryKey: ['auth', 'confirm-new-email', link],
    queryFn: async ({ client }) => {
      await api.post('/api/auth/confirm-new-email', link)
      client.removeQueries({ queryKey: currentUserQuery.queryKey })
      client.removeQueries({ queryKey: profileQuery.queryKey })
      return true
    },
    staleTime: Infinity,
  })

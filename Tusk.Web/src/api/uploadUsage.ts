import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from './client'
import type { UploadUsageDto } from './types'

export const uploadUsageQuery = queryOptions({
  queryKey: ['uploadUsage', 'list'],
  queryFn: ({ signal }) => api.get<UploadUsageDto[]>('/api/admin/upload-usage', { signal }),
  refetchOnMount: 'always',
})

export function useDoubleUploadLimit() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (userId: string) =>
      api.put<UploadUsageDto>(`/api/admin/users/${encodeURIComponent(userId)}/double-upload-limit`),
    onSuccess: (updated) =>
      queryClient.setQueryData(uploadUsageQuery.queryKey, (people) =>
        people?.map((person) => (person.userId === updated.userId ? updated : person)),
      ),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: uploadUsageQuery.queryKey }),
  })
}

import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from './client'
import type { LabelDto, LabelListItemDto, SaveLabelDto } from './types'

export const labelsQuery = queryOptions({
  queryKey: ['labels'],
  queryFn: ({ signal }) => api.get<LabelListItemDto[]>('/api/labels', { signal }),
})

function useRefreshLabels() {
  const queryClient = useQueryClient()

  return () => {
    void queryClient.invalidateQueries({ queryKey: ['tickets'] })
    return queryClient.invalidateQueries({ queryKey: labelsQuery.queryKey })
  }
}

export function useSaveLabel(id?: number) {
  return useMutation({
    mutationFn: (label: SaveLabelDto) =>
      id === undefined ? api.post<LabelDto>('/api/labels', label) : api.put<LabelDto>(`/api/labels/${id}`, label),
    onSuccess: useRefreshLabels(),
  })
}

export function useDeleteLabel(id: number) {
  return useMutation({
    mutationFn: () => api.delete(`/api/labels/${id}`),
    onSuccess: useRefreshLabels(),
  })
}

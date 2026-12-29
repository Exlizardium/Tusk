import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from './client'
import type { CommentDto, CreateCommentDto, UpdateCommentDto } from './types'

const REFRESH_INTERVAL = 15_000

const commentsPath = (ticketId: number) => `/api/tickets/${ticketId}/comments` as const

export const commentsQuery = (ticketId: number) =>
  queryOptions({
    queryKey: ['comments', 'list', { ticketId }],
    queryFn: ({ signal }) => api.get<CommentDto[]>(commentsPath(ticketId), { signal }),
    refetchInterval: REFRESH_INTERVAL,
  })

function useRefreshComments(ticketId: number) {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: commentsQuery(ticketId).queryKey })
}

export function useCreateComment(ticketId: number) {
  const queryClient = useQueryClient()
  const refreshComments = useRefreshComments(ticketId)

  return useMutation({
    mutationFn: (comment: CreateCommentDto) => api.post<CommentDto>(commentsPath(ticketId), comment),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['tickets'] })
      return refreshComments()
    },
  })
}

export function useUpdateComment(ticketId: number, commentId: number) {
  return useMutation({
    mutationFn: (comment: UpdateCommentDto) =>
      api.put<CommentDto>(`${commentsPath(ticketId)}/${commentId}`, comment),
    onSuccess: useRefreshComments(ticketId),
  })
}

export function useDeleteComment(ticketId: number, commentId: number) {
  return useMutation({
    mutationFn: () => api.delete(`${commentsPath(ticketId)}/${commentId}`),
    onSettled: useRefreshComments(ticketId),
  })
}

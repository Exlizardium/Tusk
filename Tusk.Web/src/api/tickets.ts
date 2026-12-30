import { keepPreviousData, queryOptions, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from './client'
import { labelsQuery } from './labels'
import { NOT_CLOSED, UNASSIGNED, type TicketFilterValues } from '../ticketFilters'
import type { TicketSort } from '../ticketSort'
import type {
  AssignTicketDto,
  CloseTicketDto,
  CreateTicketDto,
  PagedResultDto,
  TicketChangeDto,
  TicketDto,
  UpdateTicketContentDto,
  UpdateTicketPriorityDto,
  UpdateTicketStatusDto,
} from './types'

const PAGE_SIZE = 20

type TicketListParams = TicketFilterValues & { page?: number; sort?: TicketSort }

function toQueryString({ page = 1, status, priority, assignedTo, label, sort }: TicketListParams): string {
  const search = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) })
  if (status === NOT_CLOSED) search.set('excludeClosed', 'true')
  else if (status !== undefined) search.set('status', String(status))
  if (priority !== undefined) search.set('priority', String(priority))
  if (assignedTo === UNASSIGNED) search.set('unassigned', 'true')
  else if (assignedTo !== undefined) search.set('assignedToId', assignedTo)
  if (label !== undefined) search.set('labelId', String(label))
  if (sort) search.set('sortBy', sort.column)
  if (sort?.descending) search.set('descending', 'true')
  return search.toString()
}

const ticketListQuery = (path: `/${string}`, source: Record<string, string>, params: TicketListParams) =>
  queryOptions({
    queryKey: ['tickets', 'list', { ...source, ...params }],
    queryFn: ({ signal }) => api.get<PagedResultDto<TicketDto>>(`${path}?${toQueryString(params)}`, { signal }),
    placeholderData: keepPreviousData,
  })

export const projectTicketsQuery = (projectId: string, params: TicketListParams) =>
  ticketListQuery(projectTicketsPath(projectId), { projectId }, params)

export const queueQuery = (params: TicketListParams) => ticketListQuery('/api/tickets', { scope: 'queue' }, params)

export const myTicketsQuery = (params: TicketListParams) =>
  ticketListQuery('/api/tickets/mine', { scope: 'mine' }, params)

export const assignedTicketsQuery = (params: TicketListParams) =>
  ticketListQuery('/api/tickets/assigned', { scope: 'assigned' }, params)

const projectTicketsPath = (projectId: string) => `/api/projects/${encodeURIComponent(projectId)}/tickets` as const

export const projectTicketCountQuery = (projectId: string) =>
  queryOptions({
    queryKey: ['tickets', 'count', { projectId }],
    queryFn: ({ signal }) =>
      api.get<PagedResultDto<TicketDto>>(`${projectTicketsPath(projectId)}?pageSize=1`, { signal }),
    select: ({ totalCount }) => totalCount,
    gcTime: 0,
  })

const ticketPath = (projectId: string, ticketId: string) =>
  `${projectTicketsPath(projectId)}/${encodeURIComponent(ticketId)}` as const

export const ticketQuery = (projectId: string, ticketId: string) =>
  queryOptions({
    queryKey: ['tickets', 'detail', { projectId, ticketId }],
    queryFn: ({ signal }) => api.get<TicketDto>(ticketPath(projectId, ticketId), { signal }),
  })

export const ticketHistoryQuery = (projectId: string, ticketId: string) =>
  queryOptions({
    queryKey: ['tickets', 'history', { projectId, ticketId }],
    queryFn: ({ signal }) => api.get<TicketChangeDto[]>(`${ticketPath(projectId, ticketId)}/history`, { signal }),
  })

function useStoreTicket() {
  const queryClient = useQueryClient()

  return (ticket: TicketDto) => {
    queryClient.setQueryData(ticketQuery(String(ticket.projectId), String(ticket.id)).queryKey, ticket)
    void queryClient.invalidateQueries({ queryKey: ['tickets', 'list'] })
    void queryClient.invalidateQueries({ queryKey: ['tickets', 'history'] })
  }
}

export function useCreateTicket(projectId: string) {
  return useMutation({
    mutationFn: (ticket: CreateTicketDto) => api.post<TicketDto>(projectTicketsPath(projectId), ticket),
    onSuccess: useStoreTicket(),
  })
}

type TicketAction = { ticket: TicketDto } & (
  | { action: 'close'; body: CloseTicketDto }
  | { action: 'status'; body: UpdateTicketStatusDto }
  | { action: 'priority'; body: UpdateTicketPriorityDto }
  | { action: 'assign'; body: AssignTicketDto }
  | { action: 'reopen' | 'take' | 'take?takeOver=true' | 'unassign'; body?: undefined }
)

export function useTicketAction() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ ticket, action, body }: TicketAction) =>
      api.put<TicketDto>(`${ticketPath(String(ticket.projectId), String(ticket.id))}/${action}`, body),
    onSuccess: useStoreTicket(),
    onError: () => void queryClient.invalidateQueries({ queryKey: ['tickets'] }),
  })
}

export function useToggleLabel({ projectId, id }: TicketDto) {
  const queryClient = useQueryClient()

  return useMutation({
    scope: { id: `ticket-labels-${id}` },
    mutationFn: ({ labelId, isOn }: { labelId: number; isOn: boolean }) => {
      const path = `${ticketPath(String(projectId), String(id))}/labels/${labelId}` as const
      return isOn ? api.put<TicketDto>(path) : api.delete<TicketDto>(path)
    },
    onSuccess: useStoreTicket(),
    onError: () => {
      void queryClient.invalidateQueries({ queryKey: ['tickets'] })
      void queryClient.invalidateQueries({ queryKey: labelsQuery.queryKey })
    },
  })
}

export function useUpdateTicketContent(projectId: string, ticketId: string) {
  return useMutation({
    mutationFn: (content: UpdateTicketContentDto) =>
      api.put<TicketDto>(`${ticketPath(projectId, ticketId)}/content`, content),
    onSuccess: useStoreTicket(),
  })
}

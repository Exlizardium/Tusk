import { keepPreviousData, queryOptions } from '@tanstack/react-query'
import { api } from './client'
import type { PagedResultDto, TicketDto, TicketQueryParams } from './types'

const PAGE_SIZE = 20

type TicketListParams = Pick<TicketQueryParams, 'page' | 'status' | 'priority'>

function toQueryString({ page = 1, status, priority }: TicketListParams): string {
  const search = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) })
  if (status !== undefined) search.set('status', String(status))
  if (priority !== undefined) search.set('priority', String(priority))
  return search.toString()
}

const ticketListQuery = (path: `/${string}`, source: Record<string, string>, params: TicketListParams) =>
  queryOptions({
    queryKey: ['tickets', 'list', { ...source, ...params }],
    queryFn: ({ signal }) => api.get<PagedResultDto<TicketDto>>(`${path}?${toQueryString(params)}`, { signal }),
    placeholderData: keepPreviousData,
  })

export const projectTicketsQuery = (projectId: string, params: TicketListParams) =>
  ticketListQuery(`/api/projects/${encodeURIComponent(projectId)}/tickets`, { projectId }, params)

export const myTicketsQuery = (params: TicketListParams) =>
  ticketListQuery('/api/tickets/mine', { scope: 'mine' }, params)

export const assignedTicketsQuery = (params: TicketListParams) =>
  ticketListQuery('/api/tickets/assigned', { scope: 'assigned' }, params)

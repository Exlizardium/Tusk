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

export const projectTicketsQuery = (projectId: string, params: TicketListParams) =>
  queryOptions({
    queryKey: ['tickets', 'list', { projectId, ...params }],
    queryFn: ({ signal }) =>
      api.get<PagedResultDto<TicketDto>>(
        `/api/projects/${encodeURIComponent(projectId)}/tickets?${toQueryString(params)}`,
        { signal },
      ),
    placeholderData: keepPreviousData,
  })

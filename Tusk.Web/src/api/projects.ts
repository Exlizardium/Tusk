import { keepPreviousData, queryOptions } from '@tanstack/react-query'
import { api } from './client'
import type { PagedResultDto, ProjectDto } from './types'

const PAGE_SIZE = 20

export const projectsQuery = (page: number) =>
  queryOptions({
    queryKey: ['projects', 'list', { page }],
    queryFn: ({ signal }) =>
      api.get<PagedResultDto<ProjectDto>>(`/api/projects?page=${page}&pageSize=${PAGE_SIZE}`, { signal }),
    placeholderData: keepPreviousData,
  })

export const projectQuery = (id: string) =>
  queryOptions({
    queryKey: ['projects', 'detail', id],
    queryFn: ({ signal }) => api.get<ProjectDto>(`/api/projects/${encodeURIComponent(id)}`, { signal }),
  })

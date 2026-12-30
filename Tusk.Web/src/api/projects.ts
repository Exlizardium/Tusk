import { keepPreviousData, queryOptions, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from './client'
import type { CreateProjectDto, PagedResultDto, ProjectDto, UpdateProjectDto } from './types'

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

export function useCreateProject() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (project: CreateProjectDto) => api.post<ProjectDto>('/api/projects', project),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['projects', 'list'] }),
  })
}

export function useUpdateProject(id: number) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (project: UpdateProjectDto) => api.put<ProjectDto>(`/api/projects/${id}`, project),
    onSuccess: (project) => {
      queryClient.setQueryData(projectQuery(String(id)).queryKey, project)
      void queryClient.invalidateQueries({ queryKey: ['tickets'] })
    },
    onSettled: () => void queryClient.invalidateQueries({ queryKey: ['projects', 'list'] }),
  })
}

export function useDeleteProject() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id }: ProjectDto) => api.delete(`/api/projects/${id}`),
    onSuccess: (_, { id }) => {
      queryClient.removeQueries({ queryKey: projectQuery(String(id)).queryKey })
      void queryClient.invalidateQueries({ queryKey: ['tickets'] })
    },
    onSettled: () => void queryClient.invalidateQueries({ queryKey: ['projects', 'list'] }),
  })
}

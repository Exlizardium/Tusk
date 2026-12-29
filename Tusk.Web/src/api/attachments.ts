import { useMutation } from '@tanstack/react-query'
import { API_URL } from '../config'
import { api } from './client'
import type { AttachmentDto } from './types'

export const MAX_FILES = 5
export const MAX_FILE_SIZE = 10 * 1024 * 1024
export const ACCEPTED_FILES =
  '.png,.jpg,.jpeg,.gif,.webp,.pdf,.txt,.log,.csv,.json,.xml,.md,.doc,.xls,.ppt,.docx,.xlsx,.pptx,.zip'

export const attachmentUrl = (id: string) => `${API_URL}/api/attachments/${id}`

export const isImage = ({ contentType }: AttachmentDto) => contentType.startsWith('image/')

export function useUploadAttachment() {
  return useMutation({
    mutationFn: ({ file, signal }: { file: File; signal: AbortSignal }) => {
      const body = new FormData()
      body.append('file', file)
      return api.post<AttachmentDto>('/api/attachments', body, { signal })
    },
  })
}

export function useDeleteUnsentAttachment() {
  return useMutation({ mutationFn: (id: string) => api.delete(`/api/attachments/${id}`) })
}

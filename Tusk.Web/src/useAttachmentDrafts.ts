import { useEffect, useRef, useState } from 'react'
import { errorMessage } from './api/ApiError'
import { MAX_FILES, MAX_FILE_SIZE, useDeleteUnsentAttachment, useUploadAttachment } from './api/attachments'
import type { AttachmentDto } from './api/types'

export interface AttachmentDraft {
  key: string
  fileName: string
  size: number
  attachment?: AttachmentDto
}

export type AttachmentDraftsState = ReturnType<typeof useAttachmentDrafts>

const toDraft = (attachment: AttachmentDto): AttachmentDraft => ({
  key: attachment.id,
  fileName: attachment.fileName,
  size: attachment.size,
  attachment,
})

export function useAttachmentDrafts(saved: AttachmentDto[] = []) {
  const [savedIds] = useState(() => saved.map(({ id }) => id))
  const [drafts, setDrafts] = useState(() => saved.map(toDraft))
  const [problems, setProblems] = useState<string[]>([])
  const uploads = useRef(new Map<string, AbortController>())
  const { mutateAsync: upload } = useUploadAttachment()
  const { mutate: deleteUnsent } = useDeleteUnsentAttachment()

  useEffect(() => {
    const running = uploads.current
    return () => running.forEach((controller) => controller.abort())
  }, [])

  const uploadDraft = async (key: string, file: File) => {
    const controller = new AbortController()
    uploads.current.set(key, controller)
    try {
      const attachment = await upload({ file, signal: controller.signal })
      if (controller.signal.aborted) deleteUnsent(attachment.id)
      else setDrafts((current) => current.map((draft) => (draft.key === key ? { ...draft, attachment } : draft)))
    } catch (error) {
      if (controller.signal.aborted) return
      setDrafts((current) => current.filter((draft) => draft.key !== key))
      setProblems((current) => [...current, `${file.name}: ${errorMessage(error)}`])
    } finally {
      uploads.current.delete(key)
    }
  }

  const add = (files: File[]) => {
    const small = files.filter((file) => file.size <= MAX_FILE_SIZE)
    const accepted = small.slice(0, MAX_FILES - drafts.length).map((file) => ({ key: crypto.randomUUID(), file }))
    setProblems([
      ...files
        .filter((file) => !small.includes(file))
        .map((file) => `${file.name}: That file is too big. Use files up to 10 MB.`),
      ...(accepted.length < small.length ? [`Add at most ${MAX_FILES} files.`] : []),
    ])
    setDrafts([...drafts, ...accepted.map(({ key, file }) => ({ key, fileName: file.name, size: file.size }))])
    accepted.forEach(({ key, file }) => void uploadDraft(key, file))
  }

  const remove = ({ key, attachment }: AttachmentDraft) => {
    uploads.current.get(key)?.abort()
    if (attachment && !savedIds.includes(attachment.id)) deleteUnsent(attachment.id)
    setProblems([])
    setDrafts(drafts.filter((draft) => draft.key !== key))
  }

  const clear = () => {
    setProblems([])
    setDrafts([])
  }

  return {
    drafts,
    problems,
    ids: drafts.flatMap(({ attachment }) => (attachment ? [attachment.id] : [])),
    isUploading: drafts.some(({ attachment }) => !attachment),
    isDirty: drafts.map(({ key }) => key).join() !== savedIds.join(),
    add,
    remove,
    clear,
  }
}

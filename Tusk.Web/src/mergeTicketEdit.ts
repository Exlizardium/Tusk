import type { TicketDto } from './api/types'
import { mergeFields } from './mergeFields'

export interface TicketContent {
  title: string
  description: string | null
  attachmentIds: string[]
}

export type ConflictField = 'title' | 'description'

const textFields: ConflictField[] = ['title', 'description']

export const contentOf = ({ title, description, attachments }: TicketDto): TicketContent => ({
  title,
  description,
  attachmentIds: attachments.map(({ id }) => id),
})

export const isSameContent = (a: TicketContent, b: TicketContent) =>
  a.title === b.title && a.description === b.description && a.attachmentIds.join() === b.attachmentIds.join()

export function mergeTicketEdit(base: TicketContent, mine: TicketContent, theirs: TicketContent) {
  const { merged, conflicts } = mergeFields(textFields, base, mine, theirs)
  const attachmentIds = mergeFiles(base.attachmentIds, mine.attachmentIds, theirs.attachmentIds)
  return { merged: { ...merged, attachmentIds }, conflicts }
}

function mergeFiles(base: string[], mine: string[], theirs: string[]): string[] {
  const removedByMe = base.filter((id) => !mine.includes(id))
  const addedByMe = mine.filter((id) => !base.includes(id) && !theirs.includes(id))
  return [...theirs.filter((id) => !removedByMe.includes(id)), ...addedByMe]
}

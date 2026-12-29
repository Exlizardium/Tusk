import type { TicketDto } from './api/types'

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
  const isChangedByMe = (field: ConflictField) => mine[field] !== base[field]
  const isChangedByThem = (field: ConflictField) => theirs[field] !== base[field]

  const conflicts = textFields.filter(
    (field) => isChangedByMe(field) && isChangedByThem(field) && mine[field] !== theirs[field],
  )
  const merged: TicketContent = {
    title: isChangedByMe('title') ? mine.title : theirs.title,
    description: isChangedByMe('description') ? mine.description : theirs.description,
    attachmentIds: mergeFiles(base.attachmentIds, mine.attachmentIds, theirs.attachmentIds),
  }
  return { merged, conflicts }
}

function mergeFiles(base: string[], mine: string[], theirs: string[]): string[] {
  const removedByMe = base.filter((id) => !mine.includes(id))
  const addedByMe = mine.filter((id) => !base.includes(id) && !theirs.includes(id))
  return [...theirs.filter((id) => !removedByMe.includes(id)), ...addedByMe]
}

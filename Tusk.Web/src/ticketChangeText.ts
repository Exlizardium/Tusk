import {
  TicketChangeType,
  ticketCloseReasonLabels,
  ticketPriorityLabels,
  ticketStatusLabels,
  type TicketCloseReason,
  type TicketPriority,
  type TicketStatus,
} from './api/enums'
import type { TicketChangeDto } from './api/types'

const status = (value: string | null) => ticketStatusLabels[Number(value) as TicketStatus]
const priority = (value: string | null) => ticketPriorityLabels[Number(value) as TicketPriority]

export function ticketChangeText(change: TicketChangeDto): string {
  switch (change.type) {
    case TicketChangeType.Title:
      return `renamed this ticket: “${change.from}” → “${change.to}”`
    case TicketChangeType.Description:
      return 'edited the description'
    case TicketChangeType.Files:
      return 'changed the attached files'
    case TicketChangeType.Status:
      return `changed the status: ${status(change.from)} → ${status(change.to)}`
    case TicketChangeType.Priority:
      return `changed the priority: ${priority(change.from)} → ${priority(change.to)}`
    case TicketChangeType.Assignee:
      return assigneeText(change)
    case TicketChangeType.Closed:
      return change.to === null
        ? 'closed this ticket'
        : `closed this ticket: ${ticketCloseReasonLabels[Number(change.to) as TicketCloseReason]}`
    case TicketChangeType.Reopened:
      return 'reopened this ticket'
    case TicketChangeType.LabelAdded:
      return `added the label “${change.to}”`
    case TicketChangeType.LabelRemoved:
      return `removed the label “${change.from}”`
  }
}

function assigneeText({ userId, from, fromName, to, toName }: TicketChangeDto): string {
  const wasSomeoneElses = from !== null && from !== userId

  if (to === null) return wasSomeoneElses ? `returned this ticket from ${fromName} to the queue` : 'released this ticket'
  if (to === userId) return wasSomeoneElses ? `took this ticket over from ${fromName}` : 'took this ticket'
  return wasSomeoneElses ? `moved this ticket from ${fromName} to ${toName}` : `assigned this ticket to ${toName}`
}

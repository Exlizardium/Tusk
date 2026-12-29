import { ticketPriorityValues, ticketStatusValues, type TicketPriority, type TicketStatus } from './api/enums'

export interface TicketFilterValues {
  status?: TicketStatus
  priority?: TicketPriority
}

export function readTicketFilters(search: URLSearchParams): TicketFilterValues {
  return {
    status: ticketStatusValues.find((value) => String(value) === search.get('status')),
    priority: ticketPriorityValues.find((value) => String(value) === search.get('priority')),
  }
}

export function withFilter(search: URLSearchParams, name: keyof TicketFilterValues, value: string): URLSearchParams {
  const next = new URLSearchParams(search)
  next.delete('page')
  if (value === '') next.delete(name)
  else next.set(name, value)
  return next
}

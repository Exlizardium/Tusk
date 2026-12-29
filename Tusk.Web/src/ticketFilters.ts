import { ticketPriorityValues, ticketStatusValues, type TicketPriority, type TicketStatus } from './api/enums'

export const NOT_CLOSED = 'notClosed'

export interface TicketFilterValues {
  status?: TicketStatus | typeof NOT_CLOSED
  priority?: TicketPriority
  unassigned?: true
}

const ALL = 'all'

function readFilter<T>(value: string | null, options: readonly T[], fallback: T | undefined): T | undefined {
  if (value === ALL) return undefined
  return options.find((option) => String(option) === value) ?? fallback
}

export function readTicketFilters(search: URLSearchParams, defaults: TicketFilterValues = {}): TicketFilterValues {
  return {
    status: readFilter(search.get('status'), ticketStatusValues, defaults.status),
    priority: readFilter(search.get('priority'), ticketPriorityValues, defaults.priority),
    unassigned: defaults.unassigned && readFilter(search.get('unassigned'), [true], defaults.unassigned),
  }
}

export function withFilter(
  search: URLSearchParams,
  name: keyof TicketFilterValues,
  value: string,
  defaults: TicketFilterValues = {},
): URLSearchParams {
  const next = new URLSearchParams(search)
  next.delete('page')
  if (value === String(defaults[name] ?? '')) next.delete(name)
  else next.set(name, value === '' ? ALL : value)
  return next
}

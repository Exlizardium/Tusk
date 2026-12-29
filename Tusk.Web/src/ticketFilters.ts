import { ticketPriorityValues, ticketStatusValues, type TicketPriority, type TicketStatus } from './api/enums'

export const NOT_CLOSED = 'notClosed'
export const UNASSIGNED = 'unassigned'

export interface TicketFilterValues {
  status?: TicketStatus | typeof NOT_CLOSED
  priority?: TicketPriority
  assignedTo?: string
}

const ALL = 'all'

function readFilter<T>(value: string | null, options: readonly T[], fallback: T | undefined): T | undefined {
  if (value === ALL) return undefined
  return options.find((option) => String(option) === value) ?? fallback
}

function readAssignee(value: string | null, fallback: string | undefined): string | undefined {
  return value === ALL ? undefined : value || fallback
}

export function readTicketFilters(search: URLSearchParams, defaults: TicketFilterValues = {}): TicketFilterValues {
  return {
    status: readFilter(search.get('status'), ticketStatusValues, defaults.status),
    priority: readFilter(search.get('priority'), ticketPriorityValues, defaults.priority),
    assignedTo: 'assignedTo' in defaults ? readAssignee(search.get('assignedTo'), defaults.assignedTo) : undefined,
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

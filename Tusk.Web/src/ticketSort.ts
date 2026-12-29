import { ticketSortColumns, type TicketSortColumn } from './api/enums'

export interface TicketSort {
  column: TicketSortColumn
  descending: boolean
}

export const NEWEST_FIRST: TicketSort = { column: 'created', descending: true }
export const OLDEST_FIRST: TicketSort = { column: 'created', descending: false }

export function readTicketSort(search: URLSearchParams): TicketSort | undefined {
  const column = ticketSortColumns.find((name) => name === search.get('sort'))
  return column && { column, descending: search.get('order') === 'desc' }
}

export function toggleSort(
  search: URLSearchParams,
  column: TicketSortColumn,
  current: TicketSort,
  defaultSort: TicketSort,
): URLSearchParams {
  const descending = current.column === column && !current.descending
  const next = new URLSearchParams(search)
  next.delete('page')
  next.delete('sort')
  next.delete('order')
  if (column === defaultSort.column && descending === defaultSort.descending) return next

  next.set('sort', column)
  if (descending) next.set('order', 'desc')
  return next
}

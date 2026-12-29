import type { IsoDateString } from './api/types'

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' })

const dateTimeFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })

export function formatDate(value: IsoDateString): string {
  return dateFormat.format(new Date(value))
}

export function formatDateTime(value: IsoDateString): string {
  return dateTimeFormat.format(new Date(value))
}

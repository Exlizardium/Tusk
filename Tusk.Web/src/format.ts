import type { IsoDateString } from './api/types'

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' })

const dateTimeFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })

export function formatDate(value: IsoDateString): string {
  return dateFormat.format(new Date(value))
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} kB`
  return `${Number((bytes / 1024 / 1024).toFixed(1))} MB`
}

export function formatDateTime(value: IsoDateString): string {
  return dateTimeFormat.format(new Date(value))
}

import type { IsoDateString } from './api/types'

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' })

export function formatDate(value: IsoDateString): string {
  return dateFormat.format(new Date(value))
}

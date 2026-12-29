import type { TicketDto } from './api/types'

export const ticketPath = ({ projectId, id }: TicketDto) => `/projects/${projectId}/tickets/${id}`

import { http, HttpResponse } from 'msw'
import { TicketPriority, TicketStatus } from '../api/enums'
import type { TicketDto } from '../api/types'
import { API, server } from './server'

export function ticket(id: number, overrides: Partial<TicketDto> = {}): TicketDto {
  return {
    id,
    version: 1,
    title: `Ticket ${id}`,
    description: null,
    status: TicketStatus.Open,
    priority: TicketPriority.Medium,
    createdAt: '2026-03-15T12:00:00Z',
    updatedAt: null,
    closedAt: null,
    closedById: null,
    closedByName: null,
    closeReason: null,
    customerId: 'c1',
    customerName: 'Cara Customer',
    assignedToId: null,
    assignedToName: null,
    projectId: 7,
    projectName: 'Website',
    labels: [],
    attachments: [],
    ...overrides,
  }
}

export function mockAssignableUsers() {
  server.use(
    http.get(`${API}/api/users/assignable`, () =>
      HttpResponse.json([
        { id: 'a1', fullName: 'Adam Agent', email: 'adam@x.test' },
        { id: 'u1', fullName: 'Ann Lee', email: 'ann@x.test' },
        { id: 'b1', fullName: 'Bea Boss', email: 'bea@x.test' },
      ]),
    ),
  )
}

export function mockTickets(path: string, tickets: TicketDto[]) {
  const requests: string[] = []
  server.use(
    http.get(`${API}${path}`, ({ request }) => {
      const { search, searchParams } = new URL(request.url)
      requests.push(search)
      const matches = tickets.filter(
        (t) =>
          (!searchParams.has('status') || t.status === Number(searchParams.get('status'))) &&
          (!searchParams.has('priority') || t.priority === Number(searchParams.get('priority'))) &&
          (searchParams.get('excludeClosed') !== 'true' || t.status !== TicketStatus.Closed) &&
          (searchParams.get('unassigned') !== 'true' || t.assignedToId === null) &&
          (!searchParams.has('labelId') || t.labels.some(({ id }) => id === Number(searchParams.get('labelId')))) &&
          (!searchParams.has('assignedToId') || t.assignedToId === searchParams.get('assignedToId')),
      )
      const page = Number(searchParams.get('page'))
      const pageSize = Number(searchParams.get('pageSize'))
      return HttpResponse.json({
        items: matches.slice((page - 1) * pageSize, page * pageSize),
        page,
        pageSize,
        totalCount: matches.length,
        totalPages: Math.ceil(matches.length / pageSize),
      })
    }),
  )
  return requests
}

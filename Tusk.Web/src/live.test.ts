import type { QueryClient, QueryKey } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { currentUserQuery } from './api/auth'
import { commentsQuery } from './api/comments'
import { labelsQuery } from './api/labels'
import { projectsQuery } from './api/projects'
import { projectTicketCountQuery, queueQuery, ticketHistoryQuery, ticketQuery } from './api/tickets'
import { RECONNECT_DELAY, RETRY_DELAY, startLiveUpdates } from './live'
import { FakeConnection } from './test/live'
import { createTestQueryClient } from './test/render'

const keys = {
  me: currentUserQuery.queryKey,
  projects: projectsQuery(1).queryKey,
  labels: labelsQuery.queryKey,
  queue: queueQuery({}).queryKey,
  count: projectTicketCountQuery('1').queryKey,
  ticket7: ticketQuery('1', '7').queryKey,
  ticket8: ticketQuery('1', '8').queryKey,
  history7: ticketHistoryQuery('1', '7').queryKey,
  history8: ticketHistoryQuery('1', '8').queryKey,
  comments7: commentsQuery(7).queryKey,
  comments8: commentsQuery(8).queryKey,
} satisfies Record<string, QueryKey>

let client: QueryClient
let stop: () => void

const load = () => {
  for (const key of Object.values(keys)) client.setQueryData<unknown>(key, {})
}

const refreshed = () =>
  Object.entries(keys)
    .filter(([, key]) => client.getQueryState(key)?.isInvalidated)
    .map(([name]) => name)

const everything = Object.keys(keys)

const settle = () => vi.advanceTimersByTimeAsync(0)

const connection = () => FakeConnection.current!

async function connect() {
  await vi.waitFor(() => expect(FakeConnection.current?.starts).toBe(1))
  connection().accept()
  await settle()
  load()
}

beforeEach(() => {
  vi.useFakeTimers()
  FakeConnection.forget()
  client = createTestQueryClient()
  load()
  stop = startLiveUpdates(client)
})

afterEach(() => {
  stop()
  client.clear()
  vi.useRealTimers()
})

describe('live updates', () => {
  it('connects to the API and reloads what may have changed while connecting', async () => {
    await vi.waitFor(() => expect(FakeConnection.current?.starts).toBe(1))
    expect(connection().url).toBe('http://api.test/api/live')
    expect(refreshed()).toEqual([])

    connection().accept()
    await settle()

    expect(refreshed()).toEqual(everything)
  })

  it.each([
    ['TicketChanged', [7], ['queue', 'count', 'ticket7', 'history7']],
    ['CommentsChanged', [7], ['comments7']],
    ['ProjectsChanged', [], everything.filter((name) => name !== 'me' && name !== 'labels')],
    ['LabelsChanged', [], ['labels', 'queue', 'count', 'ticket7', 'ticket8', 'history7', 'history8']],
  ])('reloads only what %s is about', async (name, args, expected) => {
    await connect()

    connection().receive(name, ...args)

    expect(refreshed()).toEqual(expected)
  })

  it('reloads everything and connects again when the role changes', async () => {
    await connect()

    connection().receive('RoleChanged')

    expect(refreshed()).toEqual(everything)
    await vi.advanceTimersByTimeAsync(RECONNECT_DELAY)
    expect(connection().starts).toBe(2)
  })

  it('connects again after losing the connection, and catches up', async () => {
    await connect()

    connection().drop()
    await vi.advanceTimersByTimeAsync(RECONNECT_DELAY)
    expect(connection().starts).toBe(2)
    expect(refreshed()).toEqual([])
    connection().accept()
    await settle()

    expect(refreshed()).toEqual(everything)
  })

  it('keeps reloading while it cannot connect', async () => {
    await vi.waitFor(() => expect(FakeConnection.current?.starts).toBe(1))

    connection().refuse()
    await settle()
    expect(refreshed()).toEqual(everything)
    load()
    await vi.advanceTimersByTimeAsync(RETRY_DELAY)
    expect(connection().starts).toBe(2)
    connection().refuse()
    await settle()

    expect(refreshed()).toEqual(everything)
  })

  it('stays disconnected once stopped', async () => {
    await connect()

    stop()
    await vi.advanceTimersByTimeAsync(RETRY_DELAY * 2)

    expect(connection().stops).toBe(1)
    expect(connection().starts).toBe(1)
    expect(refreshed()).toEqual([])
  })

  it('never connects when stopped right away', async () => {
    stop()
    await vi.advanceTimersByTimeAsync(RETRY_DELAY * 2)

    expect(FakeConnection.current?.starts ?? 0).toBe(0)
  })
})

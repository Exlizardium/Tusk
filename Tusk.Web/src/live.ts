import type { HubConnection } from '@microsoft/signalr'
import type { QueryClient, QueryKey } from '@tanstack/react-query'
import { API_URL } from './config'

export const RECONNECT_DELAY = 1_000
export const RETRY_DELAY = 15_000

export function startLiveUpdates(queryClient: QueryClient): () => void {
  let connection: HubConnection | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  let stopped = false

  const refresh = (...keys: QueryKey[]) => {
    for (const queryKey of keys) void queryClient.invalidateQueries({ queryKey })
  }
  const refreshEverything = () => void queryClient.invalidateQueries()

  const connectIn = (delay: number) => {
    clearTimeout(timer)
    timer = setTimeout(() => void connect(), delay)
  }

  const createConnection = async () => {
    const { HubConnectionBuilder, LogLevel } = await import('@microsoft/signalr')
    const created = new HubConnectionBuilder().withUrl(`${API_URL}/api/live`).configureLogging(LogLevel.None).build()

    created.on('TicketChanged', (id: number) => {
      const ticketId = String(id)
      refresh(
        ['tickets', 'list'],
        ['tickets', 'count'],
        ['tickets', 'detail', { ticketId }],
        ['tickets', 'history', { ticketId }],
      )
    })
    created.on('CommentsChanged', (ticketId: number) => refresh(['comments', 'list', { ticketId }]))
    created.on('ProjectsChanged', () => refresh(['projects'], ['tickets'], ['comments']))
    created.on('LabelsChanged', () => refresh(['labels'], ['tickets']))
    created.on('RoleChanged', () => {
      refreshEverything()
      void created.stop()
    })
    created.onclose(() => {
      if (!stopped) connectIn(RECONNECT_DELAY)
    })
    return created
  }

  const connect = async () => {
    try {
      connection ??= await createConnection()
      if (stopped) return
      await connection.start()
    } catch {
      if (!stopped) connectIn(RETRY_DELAY)
    }
    if (!stopped) refreshEverything()
  }

  void connect()

  return () => {
    stopped = true
    clearTimeout(timer)
    void connection?.stop()
  }
}

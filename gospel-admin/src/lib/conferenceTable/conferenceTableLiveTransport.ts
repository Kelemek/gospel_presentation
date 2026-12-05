import { getSupabaseClient } from '@/lib/supabase/client'

export type TableLiveStatus = 'live' | 'reconnecting'

type LiveHandlers = {
  onCiphertext: (ciphertext: string) => void
  onStatus: (status: TableLiveStatus) => void
}

type LiveConnection = {
  channel: ReturnType<ReturnType<typeof getSupabaseClient>['channel']>
  handlers: Set<LiveHandlers>
  status: TableLiveStatus
}

const connections = new Map<string, LiveConnection>()

function statusFromSubscribe(status: string): TableLiveStatus | null {
  if (status === 'SUBSCRIBED') return 'live'
  if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') return 'reconnecting'
  return null
}

function ensureConnection(channelName: string): LiveConnection {
  const existing = connections.get(channelName)
  if (existing) return existing
  const supabase = getSupabaseClient()
  const channel = supabase.channel(channelName, {
    config: { broadcast: { self: false } },
  })
  const connection: LiveConnection = { channel, handlers: new Set(), status: 'reconnecting' }
  channel.on('broadcast', { event: 'signal' }, ({ payload }) => {
    const box = payload && typeof payload === 'object' && 'box' in payload ? payload.box : null
    if (typeof box !== 'string') return
    for (const handler of connection.handlers) handler.onCiphertext(box)
  })
  channel.subscribe((status) => {
    const next = statusFromSubscribe(status)
    if (!next) return
    connection.status = next
    for (const handler of connection.handlers) handler.onStatus(next)
  })
  connections.set(channelName, connection)
  return connection
}

export function subscribeConferenceTableLive(
  channelName: string,
  onCiphertext: (ciphertext: string) => void,
  onStatus: (status: TableLiveStatus) => void
): () => void {
  const connection = ensureConnection(channelName)
  const handler = { onCiphertext, onStatus }
  connection.handlers.add(handler)
  onStatus(connection.status)
  return () => {
    connection.handlers.delete(handler)
    if (connection.handlers.size > 0) return
    connections.delete(channelName)
    void getSupabaseClient().removeChannel(connection.channel)
  }
}

export async function publishConferenceTableLive(channelName: string, ciphertext: string): Promise<void> {
  const connection = ensureConnection(channelName)
  if (connection.status !== 'live') {
    await new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(() => {
        connection.handlers.delete(waiter)
        reject(new Error('Live channel unavailable'))
      }, 4000)
      const waiter: LiveHandlers = {
        onCiphertext: () => {},
        onStatus: (status) => {
          if (status !== 'live') return
          window.clearTimeout(timeout)
          connection.handlers.delete(waiter)
          resolve()
        },
      }
      connection.handlers.add(waiter)
    })
  }
  await connection.channel.send({
    type: 'broadcast',
    event: 'signal',
    payload: { box: ciphertext },
  })
}

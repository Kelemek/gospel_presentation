'use client'

import { useEffect, useRef, useState } from 'react'
import {
  conferenceTableLiveChannelName,
  decideLiveSignal,
  openLiveSignal,
  type LiveSignal,
} from '@/lib/conferenceTable/conferenceTableLive'
import {
  subscribeConferenceTableLive,
  type TableLiveStatus,
} from '@/lib/conferenceTable/conferenceTableLiveTransport'

export function useConferenceTableLive(options: {
  enabled: boolean
  tableKey: string | null
  deviceId: string
  onSignal: (signal: LiveSignal) => void
  onStatus: (status: TableLiveStatus) => void
}): void {
  const onSignalRef = useRef(options.onSignal)
  const onStatusRef = useRef(options.onStatus)
  const seen = useRef(new Set<string>())

  useEffect(() => {
    onSignalRef.current = options.onSignal
    onStatusRef.current = options.onStatus
  }, [options.onSignal, options.onStatus])
  const [visible, setVisible] = useState(true)

  useEffect(() => {
    const onVisibility = () => setVisible(document.visibilityState === 'visible')
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])

  useEffect(() => {
    if (!options.enabled || !options.tableKey || !visible) {
      onStatusRef.current('reconnecting')
      return undefined
    }
    const tableKey = options.tableKey
    const deviceId = options.deviceId
    let stop = () => {}
    let cancelled = false
    void conferenceTableLiveChannelName(tableKey).then((channelName) => {
      if (cancelled) return
      stop = subscribeConferenceTableLive(
        channelName,
        (ciphertext) => {
          void openLiveSignal(ciphertext, tableKey).then((signal) => {
            if (!signal) return
            const decision = decideLiveSignal(signal, {
              nowMs: Date.now(),
              ownDeviceId: deviceId,
              seen: seen.current,
            })
            if (decision !== 'accept') return
            seen.current.add(signal.eventId)
            onSignalRef.current(signal)
          })
        },
        (status) => onStatusRef.current(status)
      )
    })
    return () => {
      cancelled = true
      stop()
    }
  }, [options.deviceId, options.enabled, options.tableKey, visible])
}

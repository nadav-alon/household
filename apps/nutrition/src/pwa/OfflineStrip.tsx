import { useEffect, useState } from 'preact/hooks'
import { Icon } from 'household-ui/ui/Icon.tsx'
import CloudOffIcon from '~icons/material-symbols/cloud-off-outline'
import CloudSyncIcon from '~icons/material-symbols/cloud-sync-outline'
import type { SyncPort } from './sync-port.ts'
import './OfflineStrip.css'

type Connection = 'offline' | 'syncing' | 'synced'

/**
 * Says so while the device is offline, and after it reconnects until the pending writes have synced,
 * so a change that appears at once is known to be waiting. Reads `navigator.onLine` and follows the
 * `online` / `offline` events.
 */
export function OfflineStrip({ sync }: { sync: SyncPort }) {
  const [connection, setConnection] = useState<Connection>(() => (navigator.onLine ? 'synced' : 'offline'))

  useEffect(() => {
    // Counts the readings, so a wait overtaken by a later change of connection is ignored.
    let latest = 0
    const readOnline = () => {
      const reading = ++latest
      if (!navigator.onLine) {
        setConnection('offline')
        return
      }
      setConnection((current) => (current === 'synced' ? current : 'syncing'))
      // A wait that fails leaves the strip up: nothing says the writes got there.
      sync.waitForPendingWrites().then(
        () => {
          if (reading === latest) setConnection('synced')
        },
        (error: unknown) => console.error('Could not wait for pending writes to sync', error),
      )
    }
    readOnline()
    window.addEventListener('online', readOnline)
    window.addEventListener('offline', readOnline)
    return () => {
      latest++
      window.removeEventListener('online', readOnline)
      window.removeEventListener('offline', readOnline)
    }
  }, [sync])

  // The live region stays mounted so assistive tech, which only announces changes inside a region
  // it already knows, speaks the text when it appears.
  return (
    <div role="status" class="offline-strip">
      {connection === 'synced' ? null : (
        <>
          <Icon symbol={connection === 'offline' ? CloudOffIcon : CloudSyncIcon} size="1.5rem" />
          <p>{connection === 'offline' ? 'Offline. Changes will sync when you reconnect.' : 'Back online. Syncing your changes…'}</p>
        </>
      )}
    </div>
  )
}

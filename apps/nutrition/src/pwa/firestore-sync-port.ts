import { waitForPendingWrites, type Firestore } from 'firebase/firestore'
import type { SyncPort } from './sync-port.ts'

/** The sync port over `db`'s queue of unacknowledged writes. */
export function firestoreSyncPort(db: Firestore): SyncPort {
  return { waitForPendingWrites: () => waitForPendingWrites(db) }
}

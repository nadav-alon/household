import type { SyncPort } from './sync-port.ts'

export interface FakeSyncPort extends SyncPort {
  /** Lets every wait so far resolve, as when the server has answered the queued writes. */
  finishSync(): Promise<void>
}

/** A sync port whose waits stay pending until `finishSync`. */
export function fakeSyncPort(): FakeSyncPort {
  let waiting: (() => void)[] = []
  return {
    waitForPendingWrites: () => new Promise<void>((resolve) => waiting.push(resolve)),
    async finishSync() {
      for (const resolve of waiting) resolve()
      waiting = []
    },
  }
}

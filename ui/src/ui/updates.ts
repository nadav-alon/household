/** The slice of a PWA plugin's `registerSW` the watch needs; the app passes its own, so the kit does not depend on the plugin. */
export type RegisterSW = (options: { onNeedRefresh?: () => void }) => unknown

type Listener = (announcement: number) => void

/** How many times a newer build has announced itself; `UpdateNotice` compares it with the last one dismissed. */
let announcements = 0
const listeners = new Set<Listener>()

function announce(): void {
  announcements += 1
  for (const listener of listeners) listener(announcements)
}

/**
 * Starts watching for a newer build, once at app start: registers the service worker through the app's `registerSW`
 * and announces each time a newer build takes over, for `UpdateNotice` to show.
 */
export function startUpdateWatch(registerSW: RegisterSW): void {
  registerSW({ onNeedRefresh: announce })
  // An auto-updating worker skips waiting, so it may never report a waiting build: a page that already had a
  // controller sees the newer build take over as a controller change.
  const container = navigator.serviceWorker
  if (container?.controller) container.addEventListener('controllerchange', announce)
}

/** Notifies `listener` immediately, then on every announcement, with the running count. Returns the unsubscribe function. */
export function watchUpdates(listener: Listener): () => void {
  listeners.add(listener)
  listener(announcements)
  return () => {
    listeners.delete(listener)
  }
}

/** Forgets every announcement; for tests, which share this module-level state. */
export function resetUpdateWatch(): void {
  announcements = 0
  for (const listener of listeners) listener(announcements)
}

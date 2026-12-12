/** The slice of a PWA plugin's `registerSW` the watch needs; the app passes its own, so the kit does not depend on the PWA plugin. It may return the plugin's `updateSW`, which the watch uses to activate a waiting build. */
export type RegisterSW = (options: { onNeedRefresh?: () => void; onNeedReload?: () => void }) => unknown

type Listener = (announcement: number) => void

/** How many times a newer build has announced itself; `UpdateNotice` compares it with the last one dismissed. */
let announcements = 0
const listeners = new Set<Listener>()

let started = false
/** Whether the page has had a service worker controller, so a controller change is a newer build and not the first claim. */
let hadController = false
/** Whether a newer build is waiting, announced by `onNeedRefresh` and not yet taken over. */
let waiting = false
let updateSW: unknown
/** Whether the Member has pressed Reload, so the plugin's reload request is one they asked for. */
let reloadRequested = false
let container: ServiceWorkerContainer | undefined

function announce(): void {
  announcements += 1
  for (const listener of listeners) listener(announcements)
}

function onNeedRefresh(): void {
  waiting = true
  announce()
}

/** The plugin asks for a reload when a build takes over: only honoured once the Member has pressed Reload. */
function onNeedReload(): void {
  if (reloadRequested) window.location.reload()
}

function onControllerChange(): void {
  const wasWaiting = waiting
  waiting = false
  const isNewerBuild = hadController
  hadController = true
  // The build that took over was already announced when it was waiting.
  if (isNewerBuild && !wasWaiting) announce()
}

/**
 * Starts watching for a newer build, once at app start (a later call does nothing): registers the service worker
 * through the app's `registerSW` and announces each time a newer build takes over, for `UpdateNotice` to show.
 */
export function startUpdateWatch(registerSW: RegisterSW): void {
  if (started) return
  started = true
  // An auto-updating worker skips waiting, so it may never report a waiting build: the newer build taking over is
  // seen as a controller change. A page that started uncontrolled is claimed by the first worker, which is not an
  // update, but every later change is.
  container = navigator.serviceWorker
  hadController = !!container?.controller
  container?.addEventListener('controllerchange', onControllerChange)
  // The plugin reloads the page when a build takes over (`autoUpdate` on its own, prompt mode after `updateSW(true)`)
  // unless it is given an `onNeedReload`; ours stays quiet until the Member has pressed Reload, so the notice shows first.
  updateSW = registerSW({ onNeedRefresh, onNeedReload })
}

/** Activates the waiting build and reloads, or just reloads when no build is waiting (it has already taken over). */
export function reloadToUpdate(): void {
  if (waiting && typeof updateSW === 'function') {
    reloadRequested = true
    void updateSW(true)
  } else window.location.reload()
}

/** Notifies `listener` immediately, then on every announcement, with the running count. Returns the unsubscribe function. */
export function watchUpdates(listener: Listener): () => void {
  listeners.add(listener)
  listener(announcements)
  return () => {
    listeners.delete(listener)
  }
}

/** Undoes `startUpdateWatch` and forgets every announcement; for tests, which share this module-level state. */
export function resetUpdateWatch(): void {
  container?.removeEventListener('controllerchange', onControllerChange)
  container = undefined
  started = false
  hadController = false
  waiting = false
  updateSW = undefined
  reloadRequested = false
  announcements = 0
  for (const listener of listeners) listener(announcements)
}

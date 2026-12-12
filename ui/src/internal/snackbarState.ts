import type { ButtonAction } from '../ui/ButtonAction.ts'
import { milliseconds } from '../ui/milliseconds.ts'

export interface SnackbarMessage {
  /** What happened, for example `Deleted Bandages`. */
  text: string
  /** An optional button beside the text, for example Undo. Pressing it runs `onAction` and dismisses the snackbar. */
  action?: ButtonAction
  /** An optional second button after `action`, for example a stock update beside Undo. Pressing it behaves as pressing `action` does. */
  secondaryAction?: ButtonAction
  /** Called once when the message ends without its action pressed: timed out, dismissed, or replaced by another message. */
  onDismiss?: () => void
}

/** How long a snackbar stays before it disappears on its own. */
const snackbarDurationMs = milliseconds(6000)

type Listener = (current: SnackbarMessage | null) => void

let current: SnackbarMessage | null = null
let timer: ReturnType<typeof setTimeout> | undefined
const listeners = new Set<Listener>()
/** What is keeping the snackbar up. While any hold is active the timeout does not run. */
type Hold = 'pointer' | 'focus'
const holds = new Set<Hold>()

/** Makes `next` the current message and returns the one it ended, if any. The caller runs that message's `onDismiss` once its own state is settled. */
function publish(next: SnackbarMessage | null): SnackbarMessage | null {
  clearTimeout(timer)
  if (next === null) holds.clear()
  const outgoing = current
  current = next
  for (const listener of listeners) listener(current)
  return outgoing === next ? null : outgoing
}

/** Shows `message` in the app's one snackbar, from any screen. */
export function showSnackbar(message: SnackbarMessage): void {
  const outgoing = publish(message)
  restartTimeout(message)
  outgoing?.onDismiss?.()
}

/** Gives `message` a fresh full timeout, unless a hold keeps it up. */
function restartTimeout(message: SnackbarMessage): void {
  clearTimeout(timer)
  if (holds.size === 0) timer = setTimeout(() => dismiss(message), snackbarDurationMs)
}

/** Keeps the snackbar up until `reason` is released. */
export function hold(reason: Hold): void {
  if (!current) return
  holds.add(reason)
  clearTimeout(timer)
}

/** Releases the focus hold if focus is no longer inside `region`: removing the focused element moves focus to the body without a `focusout`. */
export function releaseStaleFocusHold(region: HTMLElement): void {
  if (holds.has('focus') && !region.contains(document.activeElement)) release('focus')
}

/** Releases `reason`; once every hold is released the message gets a fresh full timeout. */
export function release(reason: Hold): void {
  if (!current) return
  holds.delete(reason)
  restartTimeout(current)
}

/** Dismisses the snackbar if `message` is still the one showing, then runs its `onDismiss`. */
function dismiss(message: SnackbarMessage): void {
  if (current !== message) return
  publish(null)
  message.onDismiss?.()
}

/** Clears the snackbar if `message` is still the one showing, without running its `onDismiss`: its action was pressed. */
export function consume(message: SnackbarMessage): void {
  if (current === message) publish(null)
}

/** Notifies `listener` immediately, then on every change, with the current message or `null`. Returns the unsubscribe function. */
export function watchSnackbar(listener: Listener): () => void {
  listeners.add(listener)
  listener(current)
  return () => {
    listeners.delete(listener)
  }
}


/** Clears the snackbar and its timer, running the current message's `onDismiss`. For `testing/snackbar.ts`. */
export function resetSnackbarState(): void {
  publish(null)?.onDismiss?.()
}

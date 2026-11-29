import { pendingBack } from '../internal/pendingBack.ts'

/** Pops the current history entry, and holds `afterPendingPop` callers back until the traversal has landed. */
export function popEntry(): void {
  const settled: Promise<void> = new Promise((resolve) => {
    window.addEventListener(
      'popstate',
      () => {
        if (pendingBack.current === settled) pendingBack.current = null
        resolve()
      },
      { once: true },
    )
  })
  pendingBack.current = settled
  history.back()
}

/**
 * Runs `run` at once, or once the `history.back()` issued by `popEntry` has landed, so a history
 * entry pushed by `run` is not undone by that pending traversal.
 */
export function afterPendingPop(run: () => void): void {
  if (pendingBack.current) void pendingBack.current.then(run)
  else run()
}

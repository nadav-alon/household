/** The test resets of module-level state, keyed by what they clear. A module registers its own; `testing/*` runs them. Not part of the package's exports. */
export type ResetKey = 'snackbar' | 'pendingPop'

const resets = new Map<ResetKey, () => void>()

/** Registers how the module owning `key`'s state clears it. */
export function registerReset(key: ResetKey, reset: () => void): void {
  resets.set(key, reset)
}

/** Clears the state registered under `key`; does nothing if its module was never loaded, as it then has none. */
export function runReset(key: ResetKey): void {
  resets.get(key)?.()
}

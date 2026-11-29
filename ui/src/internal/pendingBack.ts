/** Set while a `history.back()` issued by `ui/pendingPop` has not yet produced its `popstate`. Shared with `testing/pendingPop.ts`, which clears it. Not part of the package's exports. */
export const pendingBack: { current: Promise<void> | null } = { current: null }

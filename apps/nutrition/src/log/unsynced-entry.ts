import type { LogEntry, UnsyncedEntry } from './log-store.ts'

/** `entry` with its push work tagged, or `undefined` when nothing is outstanding; both adapters build `unsynced()` from it. */
export function unsyncedEntry(entry: LogEntry, isDeleted: boolean): UnsyncedEntry | undefined {
  if (isDeleted) return entry.googleHealthId === undefined ? undefined : { work: 'remove', entry }
  if (entry.googleHealthId === undefined) return { work: 'create', entry }
  return entry.googleHealthStale ? { work: 'replace', entry } : undefined
}

/** A drink's hydration volume in whole ml (0 when it rounds away), since Servings can be fractional: its ml per Serving times its Servings, rounded. */
export function hydrationMl(mlPerServing: number, entry: LogEntry): number {
  return Math.round(mlPerServing * entry.servings)
}

/**
 * Like `unsyncedEntry`, for the hydration data point only a drink has. A drink whose volume rounds
 * to 0 ml has no hydration data point to create, so none is outstanding for it.
 */
export function unsyncedHydrationEntry(entry: LogEntry, isDeleted: boolean): UnsyncedEntry | undefined {
  if (isDeleted) return entry.hydrationGoogleHealthId === undefined ? undefined : { work: 'remove', entry }
  if (entry.mlPerServing === undefined) return undefined
  if (entry.hydrationGoogleHealthId === undefined) return hydrationMl(entry.mlPerServing, entry) === 0 ? undefined : { work: 'create', entry }
  return entry.hydrationGoogleHealthStale ? { work: 'replace', entry } : undefined
}

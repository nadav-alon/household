import { pendingBack } from '../internal/pendingBack.ts'

/** Test-only: forgets a history pop that never landed. For `afterEach`. */
export function resetPendingPop(): void {
  pendingBack.current = null
}

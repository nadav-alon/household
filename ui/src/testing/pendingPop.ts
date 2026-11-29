import { runReset } from '../internal/resets.ts'
import '../ui/pendingPop.ts'

/** Test-only: forgets a history pop that never landed. For `afterEach`. */
export function resetPendingPop(): void {
  runReset('pendingPop')
}

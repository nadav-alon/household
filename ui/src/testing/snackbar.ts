import { runReset } from '../internal/resets.ts'
import '../ui/Snackbar.tsx'

/** Test-only: clears the snackbar and its timer; the snackbar is module-level state that tests share. Runs the current message's `onDismiss`, so a callback left over from one test fires here. For `beforeEach` or `afterEach`. */
export function resetSnackbar(): void {
  runReset('snackbar')
}

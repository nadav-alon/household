import { resetSnackbarState } from '../internal/snackbarState.ts'

/** Test-only: clears the snackbar and its timer; the snackbar is module-level state that tests share. Runs the current message's `onDismiss`, so a callback left over from one test fires here. For `beforeEach` or `afterEach`. */
export function resetSnackbar(): void {
  resetSnackbarState()
}

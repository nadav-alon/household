import { afterEach, describe, expect, it, vi } from 'vitest'
import * as snackbarModule from '../ui/Snackbar.tsx'
import * as pendingPopModule from '../ui/pendingPop.ts'
import { resetPendingPop } from './pendingPop.ts'
import { resetSnackbar } from './snackbar.ts'

describe('the test resets', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    resetPendingPop()
  })

  it('are not exported by the component entry points', () => {
    expect(snackbarModule).not.toHaveProperty('resetSnackbar')
    expect(pendingPopModule).not.toHaveProperty('resetPendingPop')
  })

  it('resetSnackbar ends the current message, running its onDismiss', () => {
    const onDismiss = vi.fn()
    snackbarModule.showSnackbar({ text: 'Deleted', onDismiss })
    resetSnackbar()
    expect(onDismiss).toHaveBeenCalledOnce()
  })

  it('resetPendingPop lets afterPendingPop run at once after a pop that never lands', () => {
    vi.spyOn(history, 'back').mockImplementation(() => {})
    pendingPopModule.popEntry()
    const run = vi.fn()
    pendingPopModule.afterPendingPop(run)
    expect(run).not.toHaveBeenCalled()
    resetPendingPop()
    pendingPopModule.afterPendingPop(run)
    expect(run).toHaveBeenCalledOnce()
  })
})

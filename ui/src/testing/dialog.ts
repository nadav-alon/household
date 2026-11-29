import { vi } from 'vitest'
import { cleanup } from '@testing-library/preact'

/** Test-only: jsdom has no modal dialog; stands in for the browser's open/close bookkeeping. For `beforeEach`. */
export function stubModalDialog(): void {
  HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
    this.setAttribute('open', '')
  })
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
    this.removeAttribute('open')
    this.dispatchEvent(new Event('close'))
  })
}

/** Test-only: the labels of a dialog's form buttons in order, leaving out the title-row icon. */
export function actionLabels(dialog: HTMLElement): string[] {
  return [...dialog.querySelectorAll('form button')].map((button) => button.textContent ?? '')
}

/** Test-only: jsdom has no `matchMedia`; answers `(min-width: Npx)` and `(max-width: Npx)` queries for a viewport of `width` px. Undo with `vi.unstubAllGlobals()` in an `afterEach`. */
export function stubViewport(width: number): void {
  vi.stubGlobal('matchMedia', (query: string) => {
    const bound = /\((min|max)-width:\s*([\d.]+)px\)/.exec(query)
    const limit = Number(bound?.[2])
    const matches = bound?.[1] === 'min' ? width >= limit : width <= limit
    return {
      matches,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    } as unknown as MediaQueryList
  })
}

/** Test-only: for `afterEach` in a suite that renders a `Dialog`: unmounts, waits out any history pop still in flight, and clears the history entry. */
export async function teardownDialogs(): Promise<void> {
  cleanup()
  await new Promise((resolve) => setTimeout(resolve, 20))
  history.replaceState(null, '')
}

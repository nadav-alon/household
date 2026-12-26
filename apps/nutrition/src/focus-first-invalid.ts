/**
 * Scrolls the first field of `form` marked invalid into view and focuses it; does nothing when none is.
 * The field clears the sticky app bar through its `scroll-margin-top` (see screens.css).
 */
export function focusFirstInvalid(form: HTMLFormElement | null): void {
  const field = form?.querySelector<HTMLElement>('[aria-invalid="true"]')
  if (!field) return
  field.focus({ preventScroll: true })
  // jsdom lacks scrollIntoView, so tests that fail a Save without stubbing it would throw without the guard.
  field.scrollIntoView?.({ block: 'start' })
}

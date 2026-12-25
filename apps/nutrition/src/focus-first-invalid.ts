/**
 * Scrolls the first field of `form` marked invalid into view and focuses it; does nothing when none is.
 * The field clears the sticky app bar through its `scroll-margin-top` (see screens.css).
 */
export function focusFirstInvalid(form: HTMLFormElement | null): void {
  const field = form?.querySelector<HTMLElement>('[aria-invalid="true"]')
  if (field === null || field === undefined) return
  field.focus({ preventScroll: true })
  field.scrollIntoView?.({ block: 'start' })
}

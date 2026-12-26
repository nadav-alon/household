import type { ComponentChildren } from 'preact'
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import { useMediaQuery } from './useMediaQuery.ts'
import { compactViewportQuery } from './breakpoints.ts'
import { useUniqueId } from './useUniqueId.ts'
import { afterPendingPop, popEntry } from './pendingPop.ts'
import { IconButton } from './IconButton.tsx'
import { ConfirmDialog } from './ConfirmDialog.tsx'
import CloseIcon from '~icons/material-symbols/close'
import './Dialog.css'

export interface DialogProps {
  open: boolean
  /** Accessible name and visible heading. */
  title: string
  /** Called on Escape, on a tap of the backdrop, on browser back, and if the browser closes the dialog itself; the caller decides by setting `open`. With `hasUnsavedEdits` set, it is only called once the user confirms discarding them. */
  onClose: () => void
  /** Id of an element inside the dialog that describes it, for the dialog's accessible description. */
  describedBy?: string
  /** Extra class for the `<dialog>`, for a dialog that departs from the shared layout. */
  class?: string
  /** Content holds edits that closing would lose: every way of closing first opens a "Discard changes?" prompt, and only calls `onClose` when the user chooses Discard. */
  hasUnsavedEdits?: boolean
  /**
   * `basic` (the default) is a centred 280–560dp dialog at every width; the caller's actions dismiss it, so it has no Close icon.
   * `full-screen` is for long forms: below 600px it fills the viewport, with Close, the title and `confirm` in one header row
   * and the main part of any `DialogActions` row hidden; from 600px up it is a basic dialog.
   */
  variant?: 'basic' | 'full-screen'
  /**
   * Opens with focus on the title, so no control has it and a phone raises no keyboard; an `autoFocus` control inside would compete.
   * Without it the browser focuses the `autoFocus` control, or failing one the first focusable element.
   */
  focusTitle?: boolean
  /** Full-screen below 600px only: the confirming text button at the end of the header row, such as a submit button with `form=`. */
  confirm?: ComponentChildren
  /**
   * Content, or a function of the dialog's guarded close for an app's own Cancel action: wire it as `onClick={close}`.
   * It goes through the same step as Escape, so with `hasUnsavedEdits` it opens "Discard changes?" and otherwise calls `onClose` at once.
   * Calling `onClose` directly from Cancel skips that step.
   */
  children: ComponentChildren | ((guardedClose: () => void) => ComponentChildren)
}

const historyMarker = 'ui-dialog'

/** The backdrop belongs to the dialog element, so a pointer event on it targets the dialog itself, as does one on its padding: only a point outside the box is the backdrop. */
function isBackdropPoint(event: MouseEvent & { currentTarget: HTMLDialogElement }) {
  if (event.target !== event.currentTarget) return false
  const box = event.currentTarget.getBoundingClientRect()
  return event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom
}

/**
 * A native modal `<dialog>`: the browser traps focus and inerts the page behind it. Opening pushes a
 * history entry so back closes it; the entry is popped again when the caller closes it another way.
 * Each dialog tags its entry with its own id and only pops an entry it still owns, and a dialog
 * opening while another's pop is in flight waits for that pop to land before pushing its own entry.
 */
export function Dialog({ open, title, onClose, class: className, describedBy, variant = 'basic', confirm: confirmAction, hasUnsavedEdits, focusTitle, children }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const fullScreen = useMediaQuery(compactViewportQuery) && variant === 'full-screen'
  const titleId = useUniqueId()
  const entryId = useUniqueId()
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose
  const openRef = useRef(open)
  openRef.current = open
  const unsavedRef = useRef(hasUnsavedEdits)
  unsavedRef.current = hasUnsavedEdits
  /** Whether the effect below is showing the dialog: the close it issues itself on cleanup is the caller's doing, not the browser's. */
  const shownRef = useRef(false)
  const [confirmingDiscard, setConfirmingDiscard] = useState(false)
  const confirmingRef = useRef(false)
  confirmingRef.current = confirmingDiscard
  // A prompt left over from a dialog the caller closed must not greet the next opening.
  useEffect(() => {
    if (!open) setConfirmingDiscard(false)
  }, [open])
  const pressedBackdropRef = useRef(false)

  /** The control that last held focus inside the dialog, and the one to give focus back to when the prompt is dismissed. */
  const lastFocusRef = useRef<Element | null>(null)
  const restoreFocusRef = useRef<Element | null>(null)

  /** The one place that decides how a dialog closes: with unsaved edits it opens the discard prompt (after `beforePrompt`), otherwise it calls `onClose` (after `beforeClose`). */
  const closeOrPrompt = (beforePrompt?: () => void, beforeClose?: () => void) => {
    if (unsavedRef.current) {
      restoreFocusRef.current = lastFocusRef.current
      beforePrompt?.()
      setConfirmingDiscard(true)
    } else {
      beforeClose?.()
      onCloseRef.current()
    }
  }
  const requestClose = () => closeOrPrompt()

  // Dismissing the prompt hands focus back to the control the user was typing in.
  const wasConfirmingRef = useRef(false)
  useEffect(() => {
    const target = restoreFocusRef.current
    if (wasConfirmingRef.current && !confirmingDiscard && open && target instanceof HTMLElement && ref.current?.contains(target)) target.focus()
    wasConfirmingRef.current = confirmingDiscard
  }, [confirmingDiscard, open])

  // A layout effect, so closing issues the pop in the same commit as the render that closed it, not after paint: a navigation
  // that follows the close at once (a resolved lookup) must already find the pop pending.
  useLayoutEffect(() => {
    const dialog = ref.current
    if (!open || !dialog) return
    dialog.showModal()
    shownRef.current = true
    let cancelled = false
    let pushed = false
    let poppedByBack = false
    const ownsEntry = () => history.state?.[historyMarker] === entryId
    const pushEntry = () => history.pushState({ [historyMarker]: entryId }, '')
    const onPopState = () => {
      // The prompt's own back lands here too, and only dismisses the prompt.
      if (confirmingRef.current) return
      const droppedEntry = !ownsEntry()
      // With edits unsaved, a pop that leaves this dialog's entry current is the prompt's own pop landing (Keep editing),
      // not a back out of this dialog.
      if (!droppedEntry && unsavedRef.current) return
      closeOrPrompt(
        // Back already left the entry; put it back so the next back reaches the dialog again, not the screen behind it.
        () => {
          if (droppedEntry) pushEntry()
        },
        () => {
          if (droppedEntry) poppedByBack = true
        },
      )
    }
    const push = () => {
      if (cancelled) return
      pushEntry()
      pushed = true
      window.addEventListener('popstate', onPopState)
    }
    afterPendingPop(push)
    return () => {
      cancelled = true
      shownRef.current = false
      window.removeEventListener('popstate', onPopState)
      if (dialog.open) dialog.close()
      if (!pushed || poppedByBack) return
      if (ownsEntry()) popEntry()
      else if (history.state?.[historyMarker]) {
        // Closed together with a dialog stacked on it (the discard prompt, on Discard): that dialog pops its own entry in this
        // commit, and this one's is then the current entry and still to pop.
        queueMicrotask(() =>
          afterPendingPop(() => {
            if (ownsEntry()) popEntry()
          }),
        )
      }
    }
  }, [open, entryId])

  return (
    <>
      <dialog
        ref={ref}
        class={['ui-dialog', fullScreen && 'ui-dialog--full-screen', className].filter(Boolean).join(' ')}
        aria-labelledby={titleId}
        aria-describedby={describedBy}
        onCancel={(event) => {
          // Uncancelable, the browser closes the dialog regardless and the close handler asks.
          if (!event.cancelable) return
          event.preventDefault()
          requestClose()
        }}
        onMouseDown={(event) => {
          pressedBackdropRef.current = isBackdropPoint(event)
        }}
        onClick={(event) => {
          // A drag that starts inside the box and ends outside it still clicks the dialog element, so a tap only closes
          // when the press and the release both landed on the backdrop.
          const pressedBackdrop = pressedBackdropRef.current
          pressedBackdropRef.current = false
          if (pressedBackdrop && isBackdropPoint(event)) requestClose()
        }}
        onFocusIn={(event) => {
          lastFocusRef.current = event.target as Element
        }}
        onClose={(event) => {
          if (!openRef.current || !shownRef.current) return
          // The browser has already closed it (a second Escape or the Android back gesture cannot be cancelled), so unsaved edits reopen it under the prompt.
          const dialog = event.currentTarget
          closeOrPrompt(() => {
            if (!dialog.open) dialog.showModal()
          })
        }}
      >
        <div class="ui-dialog__header">
          {fullScreen && <IconButton symbol={CloseIcon} label="Close" onClick={requestClose} />}
          <h2 class={['ui-dialog__title', fullScreen && 'ui-dialog__title--large'].filter(Boolean).join(' ')} id={titleId} tabIndex={focusTitle ? -1 : undefined} autoFocus={focusTitle}>
            {title}
          </h2>
          {fullScreen && confirmAction}
        </div>
        {typeof children === 'function' ? children(requestClose) : children}
      </dialog>
      {open && confirmingDiscard && (
        <ConfirmDialog
          open
          title="Discard changes?"
          supportingText="Your unsaved changes will be lost."
          confirmLabel="Discard"
          cancelLabel="Keep editing"
          destructive
          onConfirm={() => {
            setConfirmingDiscard(false)
            onCloseRef.current()
          }}
          onCancel={() => setConfirmingDiscard(false)}
        />
      )}
    </>
  )
}

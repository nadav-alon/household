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
  /** Extra class for the `<dialog>`, for a dialog that departs from the shared layout. */
  class?: string
  /** Content holds edits that closing would lose: every way of closing first asks to confirm discarding them, and only calls `onClose` when confirmed. */
  hasUnsavedEdits?: boolean
  /**
   * `basic` (the default) is a centred 280–560dp dialog at every width; the caller's actions dismiss it, so it has no Close icon.
   * `full-screen` is for long forms: below 600px it fills the viewport, with Close, the title and `confirm` in one header row
   * and the main part of any `DialogActions` row hidden; from 600px up it is a basic dialog.
   */
  variant?: 'basic' | 'full-screen'
  /** Full-screen below 600px only: the confirming text button at the end of the header row, such as a submit button with `form=`. */
  confirm?: ComponentChildren
  children: ComponentChildren
}

const historyMarker = 'ui-dialog'
const discardPrompt = 'Discard your unsaved changes?'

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
export function Dialog({ open, title, onClose, class: className, variant = 'basic', confirm: confirmAction, hasUnsavedEdits, children }: DialogProps) {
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
  // A prompt left over from a dialog the caller closed must not greet the next opening.
  useEffect(() => {
    if (!open) setConfirmingDiscard(false)
  }, [open])
  const pressedBackdropRef = useRef(false)

  /** Whether closing may go ahead: always without unsaved edits, otherwise once the user confirms discarding them. */
  const confirmsDiscard = () => !unsavedRef.current || confirm(discardPrompt)

  /** Asks to close; with unsaved edits, opens the discard prompt instead of closing. */
  const requestClose = () => {
    if (unsavedRef.current) setConfirmingDiscard(true)
    else onCloseRef.current()
  }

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
      const droppedEntry = !ownsEntry()
      if (!confirmsDiscard()) {
        // Back already left the entry; put it back so the next back reaches the dialog again, not the screen behind it.
        if (droppedEntry) pushEntry()
        return
      }
      if (droppedEntry) poppedByBack = true
      onCloseRef.current()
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
      if (pushed && !poppedByBack && ownsEntry()) popEntry()
    }
  }, [open, entryId])

  return (
    <>
      <dialog
        ref={ref}
        class={['ui-dialog', fullScreen && 'ui-dialog--full-screen', className].filter(Boolean).join(' ')}
        aria-labelledby={titleId}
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
        onClose={(event) => {
          if (!openRef.current || !shownRef.current) return
          // The browser has already closed it (a second Escape or the Android back gesture cannot be cancelled), so unsaved edits reopen it under the prompt.
          if (!unsavedRef.current) {
            onCloseRef.current()
            return
          }
          if (!event.currentTarget.open) event.currentTarget.showModal()
          setConfirmingDiscard(true)
        }}
      >
        <div class="ui-dialog__header">
          {fullScreen && <IconButton symbol={CloseIcon} label="Close" onClick={requestClose} />}
          <h2 class={['ui-dialog__title', fullScreen && 'ui-dialog__title--large'].filter(Boolean).join(' ')} id={titleId}>
            {title}
          </h2>
          {fullScreen && confirmAction}
        </div>
        {children}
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

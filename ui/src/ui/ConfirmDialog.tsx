import { Button } from './Button.tsx'
import { Dialog } from './Dialog.tsx'
import { DialogActions } from './DialogActions.tsx'

export interface ConfirmDialogProps {
  open: boolean
  /** Accessible name and visible heading. */
  title: string
  /** The line under the title saying what confirming does. */
  supportingText: string
  confirmLabel: string
  cancelLabel: string
  onConfirm: () => void
  /** Called on the cancel button, Escape, a backdrop tap and browser back; the caller decides by setting `open`. */
  onCancel: () => void
}

/** A basic dialog that asks one question, standing in for the browser's `confirm()`. */
export function ConfirmDialog({ open, title, supportingText, confirmLabel, cancelLabel, onConfirm, onCancel }: ConfirmDialogProps) {
  return (
    <Dialog open={open} title={title} onClose={onCancel}>
      <p class="ui-confirm-dialog__supporting-text">{supportingText}</p>
      <DialogActions>
        <Button variant="text" onClick={onCancel}>
          {cancelLabel}
        </Button>
        <Button variant="text" onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  )
}

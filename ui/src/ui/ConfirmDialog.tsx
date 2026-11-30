import './ConfirmDialog.css'
import { Button } from './Button.tsx'
import { Dialog } from './Dialog.tsx'
import { useUniqueId } from './useUniqueId.ts'
import { DialogActions } from './DialogActions.tsx'

export interface ConfirmDialogProps {
  open: boolean
  /** Accessible name and visible heading. */
  title: string
  /** The line under the title saying what confirming does. */
  supportingText: string
  confirmLabel: string
  cancelLabel: string
  /** Paints the confirm button in the error colour, for an action that deletes or discards. */
  destructive?: boolean
  onConfirm: () => void
  /** Called on the cancel button, Escape, a backdrop tap and browser back; the caller decides by setting `open`. */
  onCancel: () => void
}

/** A basic dialog that asks one question, standing in for the browser's `confirm()`. */
export function ConfirmDialog({ open, title, supportingText, confirmLabel, cancelLabel, destructive, onConfirm, onCancel }: ConfirmDialogProps) {
  const supportingTextId = useUniqueId()
  return (
    <Dialog open={open} title={title} describedBy={supportingTextId} onClose={onCancel}>
      <p class="ui-confirm-dialog__supporting-text" id={supportingTextId}>{supportingText}</p>
      <DialogActions>
        <Button variant="text" onClick={onCancel}>
          {cancelLabel}
        </Button>
        <Button variant="text" destructive={destructive} onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  )
}

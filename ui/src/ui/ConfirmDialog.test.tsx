import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/preact'
import { ConfirmDialog } from './ConfirmDialog.tsx'
import { stubModalDialog } from '../testing/dialog.ts'

beforeEach(stubModalDialog)

afterEach(async () => {
  cleanup()
  await new Promise((resolve) => setTimeout(resolve, 20))
  history.replaceState(null, '')
})

function renderConfirm(props: Partial<Parameters<typeof ConfirmDialog>[0]> = {}) {
  const onConfirm = vi.fn()
  const onCancel = vi.fn()
  render(
    <ConfirmDialog
      open
      title="Delete recipe?"
      supportingText="This cannot be undone."
      confirmLabel="Delete"
      cancelLabel="Keep"
      onConfirm={onConfirm}
      onCancel={onCancel}
      {...props}
    />,
  )
  return { onConfirm, onCancel }
}

describe('ConfirmDialog', () => {
  it('shows a title, a supporting line, and cancel then confirm buttons in a basic dialog', () => {
    renderConfirm()
    const dialog = screen.getByRole('dialog', { name: 'Delete recipe?' })
    expect(dialog).toHaveTextContent('This cannot be undone.')
    expect([...dialog.querySelectorAll('.ui-dialog-actions button')].map((b) => b.textContent)).toEqual(['Keep', 'Delete'])
    expect(dialog).not.toHaveClass('ui-dialog--full-screen')
  })
})

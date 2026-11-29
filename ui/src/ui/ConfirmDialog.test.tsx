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

describe('ConfirmDialog destructive variant', () => {
  it('paints confirm in the error colour, and only confirm', () => {
    renderConfirm({ destructive: true })
    expect(screen.getByRole('button', { name: 'Delete' })).toHaveClass('ui-button--destructive')
    expect(screen.getByRole('button', { name: 'Keep' })).not.toHaveClass('ui-button--destructive')
  })

  it('leaves confirm in the primary colour by default', () => {
    renderConfirm()
    expect(screen.getByRole('button', { name: 'Delete' })).not.toHaveClass('ui-button--destructive')
  })
})

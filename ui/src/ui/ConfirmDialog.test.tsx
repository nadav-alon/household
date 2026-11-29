import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/preact'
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

describe('ConfirmDialog cancelling', () => {
  it('cancels from the cancel button', () => {
    const { onConfirm, onCancel } = renderConfirm()
    fireEvent.click(screen.getByRole('button', { name: 'Keep' }))
    expect(onCancel).toHaveBeenCalledOnce()
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it('cancels on Escape', () => {
    const { onConfirm, onCancel } = renderConfirm()
    fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }))
    expect(onCancel).toHaveBeenCalledOnce()
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it('cancels on a tap of the scrim', () => {
    const { onConfirm, onCancel } = renderConfirm()
    const dialog = screen.getByRole('dialog')
    dialog.getBoundingClientRect = () => ({ left: 100, top: 100, right: 300, bottom: 300, x: 100, y: 100, width: 200, height: 200, toJSON: () => ({}) })
    fireEvent.mouseDown(dialog, { clientX: 50, clientY: 200 })
    fireEvent.click(dialog, { clientX: 50, clientY: 200 })
    expect(onCancel).toHaveBeenCalledOnce()
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it('cancels on browser back, which drops the entry opening pushed', () => {
    const { onConfirm, onCancel } = renderConfirm()
    expect(history.state).toMatchObject({ 'ui-dialog': expect.any(String) })
    fireEvent(window, new PopStateEvent('popstate', { state: null }))
    expect(onCancel).toHaveBeenCalledOnce()
    expect(onConfirm).not.toHaveBeenCalled()
  })
})

describe('ConfirmDialog callbacks', () => {
  it('fires confirm once, and never cancel, when the caller closes it in response', () => {
    const onConfirm = vi.fn()
    const onCancel = vi.fn()
    const props = { title: 'Delete recipe?', supportingText: 'Gone.', confirmLabel: 'Delete', cancelLabel: 'Keep', onCancel }
    const { rerender } = render(<ConfirmDialog {...props} open onConfirm={() => { onConfirm(); rerender(<ConfirmDialog {...props} open={false} onConfirm={onConfirm} />) }} />)
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
    expect(onConfirm).toHaveBeenCalledOnce()
    expect(onCancel).not.toHaveBeenCalled()
  })

  it('fires cancel once when the caller closes it in response', () => {
    const onCancel = vi.fn()
    const props = { title: 'Delete recipe?', supportingText: 'Gone.', confirmLabel: 'Delete', cancelLabel: 'Keep', onConfirm: vi.fn() }
    const { rerender } = render(<ConfirmDialog {...props} open onCancel={() => { onCancel(); rerender(<ConfirmDialog {...props} open={false} onCancel={onCancel} />) }} />)
    fireEvent.click(screen.getByRole('button', { name: 'Keep' }))
    expect(onCancel).toHaveBeenCalledOnce()
    expect(props.onConfirm).not.toHaveBeenCalled()
  })
})

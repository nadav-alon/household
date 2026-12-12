import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/preact'
import { ConfirmDialog, type ConfirmDialogProps } from './ConfirmDialog.tsx'
import { stubModalDialog, teardownDialogs } from '../testing/dialog.ts'

beforeEach(stubModalDialog)

afterEach(async () => {
  vi.restoreAllMocks()
  await teardownDialogs()
})

/** Renders an open dialog whose caller closes it as soon as either callback fires, as a real caller does. */
function renderConfirm(props: Partial<ConfirmDialogProps> = {}) {
  const onConfirm = vi.fn()
  const onCancel = vi.fn()
  const base = {
    title: 'Delete recipe?',
    supportingText: 'This cannot be undone.',
    confirmLabel: 'Delete',
    cancelLabel: 'Keep',
    ...props,
  }
  const view = (open: boolean) => (
    <ConfirmDialog
      {...base}
      open={open}
      onConfirm={() => {
        onConfirm()
        rendered.rerender(view(false))
      }}
      onCancel={() => {
        onCancel()
        rendered.rerender(view(false))
      }}
    />
  )
  const rendered = render(view(true))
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

  it('has no description when it has no supporting text', () => {
    renderConfirm({ supportingText: undefined })
    expect(screen.getByRole('dialog', { name: 'Delete recipe?' })).not.toHaveAttribute('aria-describedby')
  })

  it('is described by its supporting text', () => {
    renderConfirm()
    expect(screen.getByRole('dialog', { name: 'Delete recipe?' })).toHaveAccessibleDescription('This cannot be undone.')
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

  it('cancels on a tap of the backdrop', () => {
    const { onConfirm, onCancel } = renderConfirm()
    const dialog = screen.getByRole('dialog')
    dialog.getBoundingClientRect = () => ({ left: 100, top: 100, right: 300, bottom: 300, x: 100, y: 100, width: 200, height: 200, toJSON: () => ({}) })
    fireEvent.mouseDown(dialog, { clientX: 50, clientY: 200 })
    fireEvent.click(dialog, { clientX: 50, clientY: 200 })
    expect(onCancel).toHaveBeenCalledOnce()
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it('cancels on browser back, which has already dropped the entry opening pushed, and pops nothing more', () => {
    const back = vi.spyOn(history, 'back')
    const { onConfirm, onCancel } = renderConfirm()
    expect(history.state).toMatchObject({ 'ui-dialog': expect.any(String) })
    history.replaceState(null, '')
    fireEvent(window, new PopStateEvent('popstate', { state: null }))
    expect(onCancel).toHaveBeenCalledOnce()
    expect(onConfirm).not.toHaveBeenCalled()
    expect(back).not.toHaveBeenCalled()
  })
})

describe('ConfirmDialog callbacks', () => {
  it('fires confirm once, and never cancel, when the caller closes it in response', () => {
    const { onConfirm, onCancel } = renderConfirm()
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
    expect(onConfirm).toHaveBeenCalledOnce()
    expect(onCancel).not.toHaveBeenCalled()
  })

  it('fires cancel once when the caller closes it in response', () => {
    const { onConfirm, onCancel } = renderConfirm()
    fireEvent.click(screen.getByRole('button', { name: 'Keep' }))
    expect(onCancel).toHaveBeenCalledOnce()
    expect(onConfirm).not.toHaveBeenCalled()
  })
})

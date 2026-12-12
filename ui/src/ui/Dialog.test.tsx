import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/preact'
import { Dialog } from './Dialog.tsx'
import { declaration, mediaBlock, tokenUsage, typeDeclarations, typeRoleDeclarations } from '../testing/css.ts'
import { FieldError } from './FieldError.tsx'
import { DialogActions } from './DialogActions.tsx'
import { stubModalDialog, stubViewport, teardownDialogs } from '../testing/dialog.ts'

beforeEach(stubModalDialog)

afterEach(async () => {
  await teardownDialogs()
  vi.unstubAllGlobals()
})

type Box = { left: number; top: number; right: number; bottom: number }

/** Replaces the dialog's measured box, which jsdom reports as empty. */
function stubBox(dialog: HTMLElement, box: Box) {
  dialog.getBoundingClientRect = () => ({
    ...box,
    x: box.left,
    y: box.top,
    width: box.right - box.left,
    height: box.bottom - box.top,
    toJSON: () => ({}),
  })
}

// Click coordinates in the tests below are positions relative to this box.
const box: Box = { left: 100, top: 100, right: 300, bottom: 300 }

const rule = (selector: string, property: string) => declaration('src/ui/Dialog.css', selector, property)

describe('Dialog', () => {
  it('sets a paragraph in its body in body-medium on-surface-variant', () => {
    expect(typeDeclarations('src/ui/Dialog.css', '.ui-dialog p:not([class])')).toEqual(typeRoleDeclarations('body-medium'))
    expect(rule('.ui-dialog p:not([class])', 'color')).toBe('var(--md-sys-color-on-surface-variant)')
  })

  it('leaves a paragraph that carries its own class, such as a FieldError, to that class', () => {
    render(
      <Dialog open title="New item" onClose={() => {}}>
        <p>Plain</p>
        <FieldError id="e" error="Required" />
      </Dialog>,
    )
    const selector = '.ui-dialog p:not([class])'
    expect(screen.getByText('Plain').matches(selector)).toBe(true)
    expect(screen.getByRole('alert').matches(selector)).toBe(false)
    expect(declaration('src/ui/Field.css', '.ui-field__error', 'color')).toBe('var(--md-sys-color-error)')
  })

  it('sits at elevation level 3, and a full-screen dialog has no shadow', () => {
    expect(rule('.ui-dialog', 'box-shadow')).toBe('var(--md-sys-elevation-level3)')
    expect(rule('.ui-dialog--full-screen', 'box-shadow')).toBe('none')
  })

  it('is a native dialog opened modally, named by its title', () => {
    render(
      <Dialog open title="New item" onClose={() => {}}>
        <p>Body</p>
      </Dialog>,
    )
    const dialog = screen.getByRole('dialog', { name: 'New item' })
    expect(dialog.tagName).toBe('DIALOG')
    expect(HTMLDialogElement.prototype.showModal).toHaveBeenCalledOnce()
    expect(dialog).toHaveTextContent('Body')
  })

  it('stays closed until open', () => {
    const { rerender } = render(
      <Dialog open={false} title="New item" onClose={() => {}}>
        x
      </Dialog>,
    )
    expect(HTMLDialogElement.prototype.showModal).not.toHaveBeenCalled()
    rerender(
      <Dialog open title="New item" onClose={() => {}}>
        x
      </Dialog>,
    )
    expect(HTMLDialogElement.prototype.showModal).toHaveBeenCalledOnce()
  })

  it('asks to close on Escape, leaving the open state to the caller', () => {
    const onClose = vi.fn()
    render(
      <Dialog open title="New item" onClose={onClose}>
        x
      </Dialog>,
    )
    const cancel = new Event('cancel', { cancelable: true })
    fireEvent(screen.getByRole('dialog'), cancel)
    expect(cancel.defaultPrevented).toBe(true)
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('asks once to close when the backdrop is tapped', () => {
    const onClose = vi.fn()
    render(
      <Dialog open title="New item" onClose={onClose}>
        x
      </Dialog>,
    )
    const dialog = screen.getByRole('dialog')
    stubBox(dialog, box)
    fireEvent.mouseDown(dialog, { clientX: 50, clientY: 200 })
    fireEvent.click(dialog, { clientX: 50, clientY: 200 })
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('does not ask to close when a press inside the box is released on the backdrop', () => {
    const onClose = vi.fn()
    render(
      <Dialog open title="New item" onClose={onClose}>
        <input aria-label="Name" />
      </Dialog>,
    )
    const dialog = screen.getByRole('dialog')
    stubBox(dialog, box)
    fireEvent.mouseDown(screen.getByLabelText('Name'), { clientX: 200, clientY: 200 })
    fireEvent.click(dialog, { clientX: 50, clientY: 200 })
    expect(onClose).not.toHaveBeenCalled()
  })

  it('does not ask to close when the dialog padding is tapped', () => {
    const onClose = vi.fn()
    render(
      <Dialog open title="New item" onClose={onClose}>
        x
      </Dialog>,
    )
    const dialog = screen.getByRole('dialog')
    stubBox(dialog, box)
    fireEvent.mouseDown(dialog, { clientX: 105, clientY: 105 })
    fireEvent.click(dialog, { clientX: 105, clientY: 105 })
    expect(onClose).not.toHaveBeenCalled()
  })

  it('does not ask to close when content inside the dialog is tapped', () => {
    const onClose = vi.fn()
    render(
      <Dialog open title="New item" onClose={onClose}>
        <button type="button">Save</button>
      </Dialog>,
    )
    stubBox(screen.getByRole('dialog'), box)
    const save = screen.getByRole('button', { name: 'Save' })
    fireEvent.mouseDown(save, { clientX: 200, clientY: 200 })
    fireEvent.click(save, { clientX: 200, clientY: 200 })
    expect(onClose).not.toHaveBeenCalled()
  })

  it('does not ask to close when a full-screen dialog is tapped at its edge', () => {
    const onClose = vi.fn()
    render(
      <Dialog open title="New item" onClose={onClose}>
        x
      </Dialog>,
    )
    const dialog = screen.getByRole('dialog')
    stubBox(dialog, { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight })
    fireEvent.mouseDown(dialog, { clientX: 0, clientY: 0 })
    fireEvent.click(dialog, { clientX: 0, clientY: 0 })
    fireEvent.mouseDown(dialog, { clientX: window.innerWidth, clientY: window.innerHeight })
    fireEvent.click(dialog, { clientX: window.innerWidth, clientY: window.innerHeight })
    expect(onClose).not.toHaveBeenCalled()
  })

  it('has no Close button', () => {
    render(
      <Dialog open title="New item" onClose={() => {}}>
        x
      </Dialog>,
    )
    expect(screen.queryByRole('button', { name: 'Close' })).not.toBeInTheDocument()
  })

  it('closes the native dialog when the caller closes it', () => {
    const { rerender } = render(
      <Dialog open title="New item" onClose={() => {}}>
        x
      </Dialog>,
    )
    rerender(
      <Dialog open={false} title="New item" onClose={() => {}}>
        x
      </Dialog>,
    )
    expect(HTMLDialogElement.prototype.close).toHaveBeenCalledOnce()
  })

  it('asks to close on browser back, which drops the entry opening pushed', () => {
    const onClose = vi.fn()
    render(
      <Dialog open title="New item" onClose={onClose}>
        x
      </Dialog>,
    )
    expect(history.state).toMatchObject({ 'ui-dialog': expect.any(String) })
    fireEvent(window, new PopStateEvent('popstate', { state: null }))
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('pops its history entry when closed by other means', () => {
    const back = vi.spyOn(history, 'back').mockImplementation(() => {})
    const { rerender } = render(
      <Dialog open title="New item" onClose={() => {}}>
        x
      </Dialog>,
    )
    rerender(
      <Dialog open={false} title="New item" onClose={() => {}}>
        x
      </Dialog>,
    )
    expect(back).toHaveBeenCalledOnce()
    back.mockRestore()
    fireEvent(window, new PopStateEvent('popstate', { state: null }))
  })

  it('asks to close when the browser closes the dialog itself', () => {
    const onClose = vi.fn()
    render(
      <Dialog open title="New item" onClose={onClose}>
        x
      </Dialog>,
    )
    fireEvent(screen.getByRole('dialog'), new Event('close'))
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('does not ask to close when the caller closed it', () => {
    const onClose = vi.fn()
    const { rerender } = render(
      <Dialog open title="New item" onClose={onClose}>
        x
      </Dialog>,
    )
    rerender(
      <Dialog open={false} title="New item" onClose={onClose}>
        x
      </Dialog>,
    )
    expect(onClose).not.toHaveBeenCalled()
  })

  it('leaves a history entry pushed by someone else in place when closed', () => {
    const back = vi.spyOn(history, 'back').mockImplementation(() => {})
    const { rerender } = render(
      <Dialog open title="New item" onClose={() => {}}>
        x
      </Dialog>,
    )
    history.pushState({ other: true }, '')
    rerender(
      <Dialog open={false} title="New item" onClose={() => {}}>
        x
      </Dialog>,
    )
    expect(back).not.toHaveBeenCalled()
    back.mockRestore()
  })

  it('keeps a dialog opened in the same tick as another closes open', async () => {
    const onCloseSecond = vi.fn()
    const pair = (first: boolean, second: boolean) => (
      <>
        <Dialog open={first} title="Edit" onClose={() => {}}>
          x
        </Dialog>
        <Dialog open={second} title="Confirm" onClose={onCloseSecond}>
          y
        </Dialog>
      </>
    )
    const { rerender } = render(pair(true, false))
    rerender(pair(false, true))
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(onCloseSecond).not.toHaveBeenCalled()
    expect(screen.getByRole('dialog', { name: 'Confirm' })).toHaveAttribute('open')
    expect(history.state).toMatchObject({ 'ui-dialog': expect.any(String) })
  })

  it('is a centred 280–560dp box with 28dp corners at every width, as tall as its content', () => {
        expect(mediaBlock('src/ui/Dialog.css', '(min-width: 600px)')).toBe('')
    expect(rule('.ui-dialog', 'width')).toBe('min(35rem, calc(100% - var(--md-sys-spacing-8)))')
    expect(rule('.ui-dialog', 'min-width')).toBe('min(17.5rem, calc(100% - var(--md-sys-spacing-8)))')
    expect(rule('.ui-dialog', 'height')).toBe('fit-content')
    expect(rule('.ui-dialog', 'max-height')).toBe('calc(100% - var(--md-sys-spacing-8))')
    expect(rule('.ui-dialog', 'margin')).toBe('auto')
    expect(rule('.ui-dialog', 'border-radius')).toBe('var(--md-sys-shape-corner-extra-large)')
  })

  it('is styled only from defined tokens', () => {
    const { used, undefinedTokens } = tokenUsage('src/ui/Dialog.css')
    expect(used.length).toBeGreaterThan(0)
    expect(undefinedTokens).toEqual([])
  })

  describe('full-screen', () => {
    const renderFullScreen = (onClose = () => {}, hasUnsavedEdits = false) =>
      render(
        <Dialog
          open
          variant="full-screen"
          title="New item"
          onClose={onClose}
          hasUnsavedEdits={hasUnsavedEdits}
          confirm={<button type="submit">Save</button>}
        >
          <form>
            <DialogActions destructive={<button type="button">Delete</button>}>
              <button type="button">Cancel</button>
            </DialogActions>
          </form>
        </Dialog>,
      )

    it('below 600dp fills the viewport with Close, the title and the confirm content in that order', () => {
      stubViewport(412)
      renderFullScreen()
      const dialog = screen.getByRole('dialog')
      expect(dialog).toHaveClass('ui-dialog--full-screen')
      const header = screen.getByRole('heading', { name: 'New item' }).parentElement!
      expect(header.children).toHaveLength(3)
      expect(header.children[1]).toBe(screen.getByRole('heading', { name: 'New item' }))
      expect(header.firstElementChild).toBe(screen.getByRole('button', { name: 'Close' }))
      expect(header.lastElementChild).toBe(screen.getByRole('button', { name: 'Save' }))
    })

    it('fills the viewport edge to edge with no corners and a title-large title', () => {
      expect(rule('.ui-dialog--full-screen', 'width')).toBe('100%')
      expect(rule('.ui-dialog--full-screen', 'height')).toBe('100%')
      expect(rule('.ui-dialog--full-screen', 'margin')).toBe('0')
      expect(rule('.ui-dialog--full-screen', 'border-radius')).toBe('0')
      expect(typeDeclarations('src/ui/Dialog.css', '.ui-dialog__title--large')).toMatchObject(
        typeRoleDeclarations('title-large'),
      )
    })

    it('is painted surface, not the basic dialog\'s surface-container-high', () => {
      expect(rule('.ui-dialog--full-screen', 'background')).toBe('var(--md-sys-color-surface)')
      expect(rule('.ui-dialog', 'background')).toBe('var(--md-sys-color-surface-container-high)')
    })

    it('has the top app bar\'s header: 4dp before Close, 16dp after the confirm button, 64dp tall, edge to edge', () => {
      const header = '.ui-dialog--full-screen .ui-dialog__header'
      expect(rule(header, 'padding-inline-start')).toBe('var(--shell-top-bar-padding-start-with-navigation)')
      expect(rule(header, 'padding-inline-end')).toBe('var(--md-sys-spacing-4)')
      expect(rule(header, 'min-height')).toBe('var(--shell-top-bar-height)')
      expect(rule(header, 'margin')).toBe('0 calc(-1 * var(--md-sys-spacing-4))')
    })

    it('has 16dp content margins, and no top padding above the header', () => {
      expect(rule('.ui-dialog--full-screen', 'padding')).toBe('0 var(--md-sys-spacing-4) var(--md-sys-spacing-4)')
    })

    it('stands a search bar 8dp above the list that follows it, and leaves its fill to the search bar', () => {
      expect(rule('.ui-dialog--full-screen .ui-search-bar + *', 'margin-top')).toBe('var(--md-sys-spacing-2)')
      // Inside a DialogForm the flex gap (spacing-4) adds to the margin, so the margin cancels it.
      expect(rule('.ui-dialog--full-screen .ui-dialog-form > .ui-search-bar + *', 'margin-top')).toBe(
        'calc(var(--md-sys-spacing-2) - var(--md-sys-spacing-4))',
      )
      expect(declaration('src/ui/SearchBar.css', '.ui-search-bar', 'background')).toBe(
        'var(--md-sys-color-surface-container-high)',
      )
    })

    it('asks to close from Close the way Escape does: the discard prompt opens, and Discard closes', () => {
      stubViewport(412)
      const onClose = vi.fn()
      renderFullScreen(onClose, true)
      fireEvent.click(screen.getByRole('button', { name: 'Close' }))
      expect(screen.getByRole('dialog', { name: 'Discard changes?' })).toBeInTheDocument()
      expect(onClose).not.toHaveBeenCalled()
      fireEvent.click(screen.getByRole('button', { name: 'Discard' }))
      expect(onClose).toHaveBeenCalledOnce()
    })

    it('closes at once from Close when not holding unsaved edits, without a prompt', () => {
      stubViewport(412)
      const onClose = vi.fn()
      renderFullScreen(onClose)
      fireEvent.click(screen.getByRole('button', { name: 'Close' }))
      expect(screen.queryByRole('dialog', { name: 'Discard changes?' })).not.toBeInTheDocument()
      expect(onClose).toHaveBeenCalledOnce()
    })

    it('hides the main part of a DialogActions row below 600dp and keeps the destructive action', () => {
      stubViewport(412)
      renderFullScreen()
      expect(declaration('src/ui/Dialog.css', '.ui-dialog--full-screen .ui-dialog-actions__main', 'display')).toBe('none')
      expect(screen.getByRole('dialog')).toHaveClass('ui-dialog--full-screen')
      expect(screen.getByRole('button', { name: 'Delete' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Cancel' }).closest('.ui-dialog-actions__main')).not.toBeNull()
      expect(screen.getByRole('button', { name: 'Delete' }).closest('.ui-dialog-actions__main')).toBeNull()
      expect(declaration('src/ui/Dialog.css', '.ui-dialog--full-screen .ui-dialog-actions__destructive', 'display')).toBeUndefined()
    })

    it('from 600dp up is a basic dialog: no Close, no confirm, the actions row shown', () => {
      stubViewport(600)
      renderFullScreen()
      expect(screen.getByRole('dialog')).not.toHaveClass('ui-dialog--full-screen')
      expect(screen.queryByRole('button', { name: 'Close' })).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument()
      expect(typeDeclarations('src/ui/Dialog.css', '.ui-dialog__title')).toEqual(typeRoleDeclarations('headline-small'))
    })

    it('stays a basic dialog below 600dp unless it opts in', () => {
      stubViewport(412)
      render(
        <Dialog open title="New item" onClose={() => {}} confirm={<button type="submit">Save</button>}>
          x
        </Dialog>,
      )
      expect(screen.getByRole('dialog')).not.toHaveClass('ui-dialog--full-screen')
      expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument()
    })
  })

  describe('a guarded close handed to children', () => {
    const renderWithCancel = (onClose: () => void, hasUnsavedEdits: boolean) =>
      render(
        <Dialog open hasUnsavedEdits={hasUnsavedEdits} title="New item" onClose={onClose}>
          {(close) => (
            <>
              <input aria-label="Name" />
              <button type="button" onClick={close}>
                Cancel
              </button>
            </>
          )}
        </Dialog>,
      )

    it('opens "Discard changes?" when Cancel is pressed with unsaved edits, without calling onClose', () => {
      const onClose = vi.fn()
      renderWithCancel(onClose, true)
      fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
      expect(screen.getByRole('dialog', { name: 'Discard changes?' })).toHaveAttribute('open')
      expect(onClose).not.toHaveBeenCalled()
    })

    it('leaves the dialog open with its edits on Keep editing', () => {
      const onClose = vi.fn()
      renderWithCancel(onClose, true)
      fireEvent.input(screen.getByLabelText('Name'), { target: { value: 'Milk' } })
      fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
      fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }))
      expect(screen.queryByRole('dialog', { name: 'Discard changes?' })).not.toBeInTheDocument()
      expect(screen.getByRole('dialog', { name: 'New item' })).toHaveAttribute('open')
      expect(screen.getByLabelText('Name')).toHaveValue('Milk')
      expect(onClose).not.toHaveBeenCalled()
    })

    it('calls onClose once on Discard', () => {
      const onClose = vi.fn()
      renderWithCancel(onClose, true)
      fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
      fireEvent.click(screen.getByRole('button', { name: 'Discard' }))
      expect(onClose).toHaveBeenCalledTimes(1)
    })

    it('calls onClose at once when Cancel is pressed without unsaved edits', () => {
      const onClose = vi.fn()
      renderWithCancel(onClose, false)
      fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
      expect(screen.queryByRole('dialog', { name: 'Discard changes?' })).not.toBeInTheDocument()
      expect(onClose).toHaveBeenCalledTimes(1)
    })
  })

  describe('holding unsaved edits', () => {
    afterEach(() => {
      vi.restoreAllMocks()
    })
    const renderDirty = (onClose: () => void) =>
      render(
        <Dialog open hasUnsavedEdits title="New item" onClose={onClose}>
          <input defaultValue="typed" aria-label="Name" />
        </Dialog>,
      )
    /** The next `popstate`, which the dismissed prompt's own pop produces. */
    const nextPop = () => new Promise<void>((resolve) => window.addEventListener('popstate', () => resolve(), { once: true }))
    const keepEditingAndSettle = async () => {
      const landed = nextPop()
      fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }))
      await landed
      await Promise.resolve()
    }
    const closers: Record<string, () => void> = {
      Escape: () => fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true })),
      'a backdrop tap': () => {
        const dialog = screen.getByRole('dialog')
        stubBox(dialog, box)
        fireEvent.mouseDown(dialog, { clientX: 50, clientY: 200 })
        fireEvent.click(dialog, { clientX: 50, clientY: 200 })
      },
    }

    for (const [name, close] of Object.entries(closers)) {
      it(`opens the discard prompt on ${name} instead of closing, and Keep editing returns to the untouched edits and focus`, async () => {
        const onClose = vi.fn()
        renderDirty(onClose)
        screen.getByRole('textbox', { name: 'Name' }).focus()
        close()
        const prompt = screen.getByRole('dialog', { name: 'Discard changes?' })
        expect(prompt).toHaveAttribute('open')
        expect(prompt).toHaveAccessibleDescription('Your unsaved changes will be lost.')
        expect(onClose).not.toHaveBeenCalled()
        await keepEditingAndSettle()
        expect(screen.queryByRole('dialog', { name: 'Discard changes?' })).not.toBeInTheDocument()
        expect(onClose).not.toHaveBeenCalled()
        expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('typed')
        expect(screen.getByRole('textbox', { name: 'Name' })).toHaveFocus()
      })

      it(`closes on ${name} once Discard is chosen, leaving no history entry behind`, async () => {
        const onClose = vi.fn()
        const { rerender } = renderDirty(onClose)
        close()
        fireEvent.click(screen.getByRole('button', { name: 'Discard' }))
        expect(onClose).toHaveBeenCalledOnce()
        rerender(<Dialog open={false} hasUnsavedEdits title="New item" onClose={onClose}>x</Dialog>)
        await waitFor(() => expect(history.state?.['ui-dialog']).toBeUndefined())
      })

      it(`closes at once on ${name} when not holding unsaved edits`, () => {
        const onClose = vi.fn()
        render(
          <Dialog open title="New item" onClose={onClose}>
            x
          </Dialog>,
        )
        close()
        expect(screen.queryByRole('dialog', { name: 'Discard changes?' })).not.toBeInTheDocument()
        expect(onClose).toHaveBeenCalledOnce()
      })
    }

    it('does not ask when the caller unmounts it over unsaved edits', () => {
      const confirmSpy = vi.spyOn(window, 'confirm')
      const onClose = vi.fn()
      const { unmount } = renderDirty(onClose)
      unmount()
      expect(confirmSpy).not.toHaveBeenCalled()
      expect(onClose).not.toHaveBeenCalled()
    })

    it('opens the discard prompt when the browser closes it uncancelably, and reopens it', async () => {
      const onClose = vi.fn()
      renderDirty(onClose)
      const dialog = screen.getByRole<HTMLDialogElement>('dialog', { name: 'New item' })
      fireEvent(dialog, new Event('cancel', { cancelable: false }))
      dialog.close()
      expect(await screen.findByRole('dialog', { name: 'Discard changes?' })).toBeInTheDocument()
      expect(onClose).not.toHaveBeenCalled()
      expect(dialog.open).toBe(true)
      expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('typed')
    })

    it('returns focus to the field being typed in when Keep editing follows a forced browser close', async () => {
      renderDirty(vi.fn())
      const field = screen.getByRole('textbox', { name: 'Name' })
      field.focus()
      screen.getByRole<HTMLDialogElement>('dialog', { name: 'New item' }).close()
      await screen.findByRole('dialog', { name: 'Discard changes?' })
      await waitFor(() => expect(history.state?.['ui-dialog']).toBeDefined())
      await keepEditingAndSettle()
      expect(field).toHaveFocus()
    })

    it('closes when the browser closes it uncancelably and Discard is chosen', async () => {
      const onClose = vi.fn()
      renderDirty(onClose)
      screen.getByRole<HTMLDialogElement>('dialog', { name: 'New item' }).close()
      fireEvent.click(await screen.findByRole('button', { name: 'Discard' }))
      expect(onClose).toHaveBeenCalledOnce()
    })

    const back = () =>
      new Promise<void>((resolve) => {
        window.addEventListener('popstate', () => resolve(), { once: true })
        history.back()
      })

    it('opens the discard prompt on browser back with the dialog entry restored, and Keep editing returns to the edits', async () => {
      const onClose = vi.fn()
      renderDirty(onClose)
      await back()
      expect(await screen.findByRole('dialog', { name: 'Discard changes?' })).toBeInTheDocument()
      expect(onClose).not.toHaveBeenCalled()
      expect(history.state).toMatchObject({ 'ui-dialog': expect.any(String) })
      screen.getByRole('textbox', { name: 'Name' }).focus()
      await keepEditingAndSettle()
      expect(screen.queryByRole('dialog', { name: 'Discard changes?' })).not.toBeInTheDocument()
      expect(onClose).not.toHaveBeenCalled()
      expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('typed')
    })

    it('closes on Discard after a browser back', async () => {
      const onClose = vi.fn()
      renderDirty(onClose)
      await back()
      fireEvent.click(await screen.findByRole('button', { name: 'Discard' }))
      expect(onClose).toHaveBeenCalledOnce()
    })

    it('treats browser back from the prompt as Keep editing, not as a second discard', async () => {
      const onClose = vi.fn()
      renderDirty(onClose)
      fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }))
      await screen.findByRole('dialog', { name: 'Discard changes?' })
      await waitFor(() => expect(history.state?.['ui-dialog']).toBeDefined())
      await back()
      await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Discard changes?' })).not.toBeInTheDocument())
      expect(onClose).not.toHaveBeenCalled()
      expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('typed')
    })
  })
})

describe('Dialog title type', () => {
  it('is set in headline-small', () => {
    expect(typeDeclarations('src/ui/Dialog.css', '.ui-dialog__title')).toEqual(typeRoleDeclarations('headline-small'))
  })
})

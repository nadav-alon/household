import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/preact'
import AddIcon from '~icons/material-symbols/add'
import { Fab } from './Fab.tsx'
import { mediaBlock, outsideMediaBlock, ownsNoStateLayer, read, tokenUsage } from '../testing/css.ts'

describe('Fab', () => {
  it('renders a native button named by its label, with a decorative icon', () => {
    const { container } = render(<Fab symbol={AddIcon} label="Add item" />)
    const button = screen.getByRole('button', { name: 'Add item' })
    expect(button.tagName).toBe('BUTTON')
    expect(button).toHaveAttribute('type', 'button')
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  })

  it('shows the shared state layer', () => {
    render(<Fab symbol={AddIcon} label="Add item" />)
    expect(screen.getByRole('button')).toHaveClass('ui-state-layer')
    expect(ownsNoStateLayer('src/ui/Fab.css')).toBe(true)
  })

  it('keeps the shared state layer off while disabled: a native :disabled button, which the recipe excludes', () => {
    render(<Fab symbol={AddIcon} label="Add item" disabled />)
    const button = screen.getByRole('button')
    expect(button).toBeDisabled()
    expect(button).toHaveClass('ui-state-layer')
    expect(read('src/ui/stateLayer.css')).toContain(':not(:disabled, [aria-disabled="true"])')
  })

  it('shows its label beside the icon when extended, named by that text', () => {
    const { container } = render(<Fab symbol={AddIcon} label="Log" extended />)
    const button = screen.getByRole('button', { name: 'Log' })
    expect(button).toHaveClass('ui-fab', 'ui-fab-extended')
    expect(button).not.toHaveAttribute('aria-label')
    expect(button).toHaveTextContent('Log')
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  })

  it('stays icon-only by default', () => {
    render(<Fab symbol={AddIcon} label="Add item" />)
    expect(screen.getByRole('button')).not.toHaveClass('ui-fab-extended')
    expect(screen.getByRole('button')).toHaveTextContent('')
  })

  it('sizes the extended form to its content: 56dp tall, 16dp padding, label-large', () => {
    const css = read('src/ui/Fab.css').replace(/\s+/g, ' ')
    expect(css).toContain('.ui-fab-extended { width: auto;')
    expect(css).toContain('padding: 0 var(--md-sys-spacing-4);')
    expect(css).toContain('var(--md-sys-typescale-label-large-size)')
  })

  it('keeps native click behaviour', () => {
    const onClick = vi.fn()
    render(<Fab symbol={AddIcon} label="Add item" onClick={onClick} />)
    fireEvent.click(screen.getByRole('button'))
    expect(onClick).toHaveBeenCalledOnce()
  })

  it('is styled only from defined tokens', () => {
    const { used, undefinedTokens } = tokenUsage('src/ui/Fab.css')
    expect(used.length).toBeGreaterThan(0)
    expect(undefinedTokens).toEqual([])
  })

  it('keeps the phone offset and, from 600px, insets from the content column rather than the viewport edge', () => {
    const css = read('src/ui/Fab.css').replace(/\s+/g, ' ')
    expect(css).toContain('z-index: 1; inset-inline-end: var(--md-sys-spacing-4);')
    expect(css).toContain(
      'inset-inline-end: max( var(--md-sys-spacing-4), calc((100% - var(--shell-rail-width) - var(--shell-content-width)) / 2 + var(--md-sys-spacing-4)) );',
    )
  })

  it('sits its bottom offset on the shared bottom clearance', () => {
    expect(outsideMediaBlock('src/ui/Fab.css', '(min-width: 600px)')).toContain(
      'bottom: calc(var(--shell-bottom-clearance) + var(--md-sys-spacing-4));',
    )
    expect(mediaBlock('src/ui/Fab.css', '(min-width: 600px)')).not.toContain('bottom:')
  })
})

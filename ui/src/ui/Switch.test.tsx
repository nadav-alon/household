import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/preact'
import { Switch } from './Switch.tsx'
import { declaration, tokenUsage } from '../testing/css.ts'

describe('Switch', () => {
  it('is a checkbox with role switch, named by its label', () => {
    render(<Switch label="Sync" />)
    const control = screen.getByRole('switch', { name: 'Sync' })
    expect(control).toHaveAttribute('type', 'checkbox')
  })

  it('is named by its aria-label when it has no label, and renders no label element', () => {
    const { container } = render(<Switch aria-label="Sync" />)
    expect(screen.getByRole('switch', { name: 'Sync' })).toBeInTheDocument()
    expect(container.querySelector('label')).toBeNull()
  })

  it('passes checked and disabled through', () => {
    render(<Switch aria-label="Sync" checked disabled />)
    const control = screen.getByRole('switch', { name: 'Sync' })
    expect(control).toBeChecked()
    expect(control).toBeDisabled()
  })

  it('toggles from its label and reports the change through onChange', () => {
    const onChange = vi.fn()
    render(<Switch label="Sync" onChange={onChange} />)

    fireEvent.click(screen.getByText('Sync'))

    expect(screen.getByRole('switch')).toBeChecked()
    expect(onChange).toHaveBeenCalledOnce()
  })
})

const stylesheet = 'src/ui/Switch.css'
const checkedTrack = '.ui-switch__input:checked ~ .ui-switch__track'

describe('Switch geometry', () => {
  it('has a 52×32dp track in a 48dp target', () => {
    expect(declaration(stylesheet, '.ui-switch__track', 'width')).toBe('3.25rem')
    expect(declaration(stylesheet, '.ui-switch__track', 'height')).toBe('2rem')
    expect(declaration(stylesheet, '.ui-switch__control', 'height')).toBe('3rem')
    expect(declaration(stylesheet, '.ui-switch__input', 'inset')).toBe('0')
    expect(declaration(stylesheet, '.ui-switch__input', 'width')).toBe('100%')
    expect(declaration(stylesheet, '.ui-switch__input', 'height')).toBe('100%')
  })

  it('has a 16dp handle off and a 24dp handle on', () => {
    expect(declaration(stylesheet, '.ui-switch__handle', 'width')).toBe('1rem')
    expect(declaration(stylesheet, '.ui-switch__handle', 'height')).toBe('1rem')
    expect(declaration(stylesheet, `${checkedTrack} .ui-switch__handle`, 'width')).toBe('1.5rem')
    expect(declaration(stylesheet, `${checkedTrack} .ui-switch__handle`, 'height')).toBe('1.5rem')
  })

  it('is a primary track with an on-primary handle once on', () => {
    expect(declaration(stylesheet, checkedTrack, 'background')).toBe('var(--md-sys-color-primary)')
    expect(declaration(stylesheet, `${checkedTrack} .ui-switch__handle`, 'background')).toBe('var(--md-sys-color-on-primary)')
  })

  it('is styled only from defined tokens', () => {
    const { used, undefinedTokens } = tokenUsage(stylesheet)
    expect(used.length).toBeGreaterThan(0)
    expect(undefinedTokens).toEqual([])
  })
})

describe('Switch disabled', () => {
  it('is inert: a click neither toggles it nor calls onChange', () => {
    const onChange = vi.fn()
    render(<Switch label="Sync" disabled onChange={onChange} />)

    fireEvent.click(screen.getByText('Sync'))

    expect(screen.getByRole('switch')).not.toBeChecked()
    expect(onChange).not.toHaveBeenCalled()
  })

  it('draws the track at 38% and the label in on-surface at 38%, with the default cursor', () => {
    expect(declaration(stylesheet, '.ui-switch__input:disabled ~ .ui-switch__track', 'opacity')).toBe('0.38')
    expect(declaration(stylesheet, '.ui-switch--labelled:has(.ui-switch__input:disabled) .ui-switch__label', 'color')).toBe(
      'color-mix(in srgb, var(--md-sys-color-on-surface) 38%, transparent)',
    )
    expect(declaration(stylesheet, '.ui-switch__input:disabled', 'cursor')).toBe('default')
    expect(declaration(stylesheet, '.ui-switch--labelled:has(.ui-switch__input:disabled)', 'cursor')).toBe('default')
  })
})

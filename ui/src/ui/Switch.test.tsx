import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/preact'
import { Switch } from './Switch.tsx'
import { declaration, mediaBlock, outsideMediaBlock, selectors, tokenUsage } from '../testing/css.ts'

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

describe('Switch handle position', () => {
  it('puts the off handle 8dp and the on handle 4dp from the track edge, border included', () => {
    expect(declaration(stylesheet, '.ui-switch__track', 'padding')).toBe('0 0.375rem')
    expect(declaration(stylesheet, '.ui-switch__input:checked ~ .ui-switch__track', 'padding')).toBe('0 0.125rem')
  })
})

describe('Switch keyboard', () => {
  it('is a native checkbox that takes focus, so Space toggles it with no handler of its own', () => {
    render(<Switch aria-label="Sync" />)
    const control = screen.getByRole('switch')

    control.focus()

    expect(control).toHaveFocus()
    expect(control).toHaveProperty('tabIndex', 0)
    expect(control.tagName).toBe('INPUT')
    expect(control).toHaveAttribute('type', 'checkbox')
  })

  it('shows a focus ring on the track while the input has keyboard focus', () => {
    const ring = '.ui-switch__input:focus-visible ~ .ui-switch__track'
    expect(declaration(stylesheet, ring, 'outline')).toBe('2px solid var(--md-sys-color-primary)')
    expect(declaration(stylesheet, ring, 'outline-offset')).toBe('2px')
  })
})

describe('Switch state layer', () => {
  const handle = '.ui-switch__track .ui-switch__handle'
  const onSurface = (percent: number) => `color-mix(in srgb, var(--md-sys-color-on-surface) ${percent}%, transparent)`
  const primary = (percent: number) => `color-mix(in srgb, var(--md-sys-color-primary) ${percent}%, transparent)`

  it('is a 40dp circle centred on the handle: a ring of spread (40dp - handle) / 2, clear until a state sets its colour', () => {
    expect(declaration(stylesheet, '.ui-switch__handle', 'box-shadow')).toBe(
      '0 0 0 var(--ui-switch-layer-spread, 0.75rem) var(--ui-switch-layer, transparent)',
    )
    expect(declaration(stylesheet, `${checkedTrack} .ui-switch__handle`, '--ui-switch-layer-spread')).toBe('0.5rem')
  })

  it('shows on-surface at 8% on hover, primary when on, only inside (hover: hover)', () => {
    expect(outsideMediaBlock(stylesheet, '(hover: hover)')).not.toMatch(/:hover/)
    const hover = mediaBlock(stylesheet, '(hover: hover)')
    const rule = (state: string, colour: string) => `${state}:not(:disabled) ~ ${handle} {\n    --ui-switch-layer: ${colour};`
    expect(hover).toContain(rule('.ui-switch__input:hover', onSurface(8)))
    expect(hover).toContain(rule('.ui-switch__input:checked:hover', primary(8)))
  })

  it('shows the layer at 10% on keyboard focus, in primary when on', () => {
    const focused = (checked: string) => `.ui-switch__input${checked}:focus-visible:not(:disabled) ~ ${handle}`
    expect(declaration(stylesheet, focused(''), '--ui-switch-layer')).toBe(onSurface(10))
    expect(declaration(stylesheet, focused(':checked'), '--ui-switch-layer')).toBe(primary(10))
  })

  it('shows the layer at 10% on press, outside (hover: hover) so touch gets it, and grows the handle to 28dp', () => {
    const pressed = (checked: string) => `.ui-switch__input${checked}:active:not(:disabled) ~ ${handle}`
    expect(declaration(stylesheet, pressed(''), '--ui-switch-layer')).toBe(onSurface(10))
    expect(declaration(stylesheet, pressed(':checked'), '--ui-switch-layer')).toBe(primary(10))
    expect(declaration(stylesheet, pressed(''), 'width')).toBe('1.75rem')
    expect(declaration(stylesheet, pressed(''), 'height')).toBe('1.75rem')
    expect(declaration(stylesheet, pressed(''), '--ui-switch-layer-spread')).toBe('0.375rem')
    expect(mediaBlock(stylesheet, '(hover: hover)')).not.toMatch(/:active/)
  })

  it('grows the pressed handle in place: the growth leaves the padding (off) or margin (on) on the handle\'s side, so its centre stays put', () => {
    expect(declaration(stylesheet, '.ui-switch__input:not(:checked):active:not(:disabled) ~ .ui-switch__track', 'padding-inline-start')).toBe('0')
    expect(declaration(stylesheet, `.ui-switch__input:checked:active:not(:disabled) ~ ${handle}`, 'margin-inline-end')).toBe('-0.125rem')
  })

  it('animates the ring with the handle, so the layer never dips below 40dp mid-transition', () => {
    const transition = declaration(stylesheet, '.ui-switch__handle', 'transition')
    for (const property of ['width', 'height', 'margin', 'box-shadow']) expect(transition).toContain(`${property} 100ms`)
    expect(declaration(stylesheet, '.ui-switch__track', 'transition')).toBe('padding 100ms')
  })

  it('shows no state layer on a disabled input: every state rule excludes :disabled', () => {
    const rules = selectors(stylesheet)
    const stateRules = rules.filter((selector) => /:(hover|focus|active)/.test(selector) && selector.endsWith('.ui-switch__handle'))
    expect(stateRules).toHaveLength(7)
    for (const selector of stateRules) expect(selector).toContain(':not(:disabled)')
  })
})

import { describe, expect, it, vi } from 'vitest'
import HomeIcon from '~icons/material-symbols/home'
import { cleanup, fireEvent, render, screen } from '@testing-library/preact'
import { FilterChip } from './FilterChip.tsx'
import { declaration, read, ownsNoStateLayer, tokenUsage, typeDeclarations, typeRoleDeclarations } from '../testing/css.ts'

const stylesheet = 'src/ui/FilterChip.css'
const selectedChip = ".ui-filter-chip[aria-pressed='true']"

describe('FilterChip', () => {
  it('is a button pressed only while selected', () => {
    const { rerender } = render(<FilterChip label="Pharmacy" selected={false} onToggle={() => {}} />)
    expect(screen.getByRole('button', { name: 'Pharmacy', pressed: false })).toBeInTheDocument()

    rerender(<FilterChip label="Pharmacy" selected onToggle={() => {}} />)
    expect(screen.getByRole('button', { name: 'Pharmacy', pressed: true })).toBeInTheDocument()
  })

  it('calls onToggle when pressed', () => {
    const onToggle = vi.fn()
    render(<FilterChip label="Pharmacy" selected={false} onToggle={onToggle} />)

    fireEvent.click(screen.getByRole('button', { name: 'Pharmacy' }))

    expect(onToggle).toHaveBeenCalledOnce()
  })

  it('shows the shared state layer', () => {
    render(<FilterChip label="Dairy" selected={false} onToggle={() => {}} />)
    expect(screen.getByRole('button')).toHaveClass('ui-state-layer')
    expect(ownsNoStateLayer(stylesheet)).toBe(true)
  })

  it('keeps its label on one line and grows to fit it, as a chip nested in a display: contents group', () => {
    // jsdom does no layout, so this checks what the cascade gives the rendered chip: a chip inside a
    // `display: contents` group is not reached by a row's `> * { flex: none }`, so it must set `flex-shrink` itself.
    const style = document.createElement('style')
    style.textContent = read(stylesheet)
    document.head.append(style)
    try {
      render(
        <div style={{ display: 'flex', width: '360px' }}>
          <div role="group" style={{ display: 'contents' }}>
            <FilterChip label="Super Pharm" selected={false} onToggle={() => {}} />
          </div>
        </div>,
      )
      const chip = screen.getByRole('button', { name: 'Super Pharm' })
      expect(getComputedStyle(chip).flexShrink).toBe('0')
      expect(getComputedStyle(chip).whiteSpace).toBe('nowrap')
    } finally {
      style.remove()
    }
  })

  it('is styled only from defined tokens', () => {
    const { used, undefinedTokens } = tokenUsage(stylesheet)
    expect(used.length).toBeGreaterThan(0)
    expect(undefinedTokens).toEqual([])
  })
})

describe('FilterChip label type', () => {
  it('is set in label-large', () => {
    expect(typeDeclarations(stylesheet, '.ui-filter-chip')).toEqual(typeRoleDeclarations('label-large'))
  })
})

describe('FilterChip size', () => {
  it('is a 2rem container with the small corner', () => {
    expect(declaration(stylesheet, '.ui-filter-chip', 'box-sizing')).toBe('border-box')
    expect(declaration(stylesheet, '.ui-filter-chip', 'height')).toBe('2rem')
    expect(declaration(stylesheet, '.ui-filter-chip', 'min-height')).toBeUndefined()
    expect(declaration(stylesheet, '.ui-filter-chip', 'border-radius')).toBe('var(--md-sys-shape-corner-small)')
  })

  it('extends the hit area to at least 3rem tall, centred, without changing layout', () => {
    const hitArea = '.ui-filter-chip::after'
    expect(declaration(stylesheet, '.ui-filter-chip', 'position')).toBe('relative')
    expect(declaration(stylesheet, hitArea, 'content')).toBe("''")
    expect(declaration(stylesheet, hitArea, 'position')).toBe('absolute')
    expect(declaration(stylesheet, hitArea, 'top')).toBe('50%')
    expect(declaration(stylesheet, hitArea, 'inset-inline-start')).toBe('0')
    expect(declaration(stylesheet, hitArea, 'width')).toBe('100%')
    expect(declaration(stylesheet, hitArea, 'height')).toBe('max(100%, 3rem)')
    expect(declaration(stylesheet, hitArea, 'transform')).toBe('translateY(-50%)')
  })
})

describe('FilterChip outline', () => {
  it('is a 1dp outline while unselected, and transparent but the same width while selected', () => {
    expect(declaration(stylesheet, '.ui-filter-chip', 'border')).toBe('1px solid var(--md-sys-color-outline)')
    expect(declaration(stylesheet, selectedChip, 'border-color')).toBe('transparent')
    expect(declaration(stylesheet, selectedChip, 'border')).toBeUndefined()
    expect(declaration(stylesheet, selectedChip, 'border-width')).toBeUndefined()
  })
})

describe('FilterChip check icon', () => {
  it('shows a hidden leading check only while selected', () => {
    const { container, rerender } = render(<FilterChip label="Pharmacy" selected={false} onToggle={() => {}} />)
    expect(container.querySelector('svg')).toBeNull()

    rerender(<FilterChip label="Pharmacy" selected onToggle={() => {}} />)
    const button = screen.getByRole('button', { name: 'Pharmacy', pressed: true })
    const icon = button.querySelector('svg')
    expect(icon).toHaveAttribute('aria-hidden', 'true')
    expect(icon).toHaveAttribute('width', '1.125rem')
    expect(icon).toHaveAttribute('height', '1.125rem')
    expect(button.firstElementChild).toBe(icon)
  })

  it('pads 8dp before the icon, 16dp without it, 16dp trailing', () => {
    expect(declaration(stylesheet, '.ui-filter-chip', 'padding-inline')).toBe('var(--md-sys-spacing-4)')
    expect(declaration(stylesheet, selectedChip, 'padding-inline-start')).toBe('var(--md-sys-spacing-2)')
    expect(declaration(stylesheet, selectedChip, 'padding-inline-end')).toBeUndefined()
    expect(declaration(stylesheet, selectedChip, 'padding-inline')).toBeUndefined()
    expect(declaration(stylesheet, selectedChip, 'gap')).toBe('var(--md-sys-spacing-2)')
  })
})

describe('FilterChip leading icon', () => {
  it('shows the icon at 18dp before the label while unselected, hidden from assistive tech', () => {
    render(<FilterChip label="Pantry" selected={false} onToggle={() => {}} icon={HomeIcon} />)
    const button = screen.getByRole('button', { name: 'Pantry', pressed: false })
    const icon = button.querySelector('svg')
    expect(icon).toHaveAttribute('aria-hidden', 'true')
    expect(icon).toHaveAttribute('width', '1.125rem')
    expect(icon).toHaveAttribute('height', '1.125rem')
    expect(button.firstElementChild).toBe(icon)
  })

  it('pads 8dp before the icon with an 8dp gap', () => {
    expect(declaration(stylesheet, '.ui-filter-chip--icon', 'padding-inline-start')).toBe('var(--md-sys-spacing-2)')
    expect(declaration(stylesheet, '.ui-filter-chip--icon', 'gap')).toBe('var(--md-sys-spacing-2)')
  })

  it('looks as before without an icon', () => {
    render(<FilterChip label="Pantry" selected={false} onToggle={() => {}} />)
    const button = screen.getByRole('button', { name: 'Pantry' })
    expect(button.querySelector('svg')).toBeNull()
    expect(button).not.toHaveClass('ui-filter-chip--icon')
  })
})

describe('FilterChip leading icon while selected', () => {
  it('shows the check instead of the icon', () => {
    const { container } = render(<FilterChip label="Pantry" selected onToggle={() => {}} />)
    const checkMarkup = container.querySelector('svg')?.innerHTML
    cleanup()

    render(<FilterChip label="Pantry" selected onToggle={() => {}} icon={HomeIcon} />)
    const button = screen.getByRole('button', { name: 'Pantry', pressed: true })
    expect(button.querySelectorAll('svg')).toHaveLength(1)
    expect(button.querySelector('svg')?.innerHTML).toBe(checkMarkup)
    expect(button.firstElementChild).toBe(button.querySelector('svg'))
  })
})

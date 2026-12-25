import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/preact'
import { SegmentedButton } from './SegmentedButton.tsx'
import HomeIcon from '~icons/material-symbols/home'
import SettingsIcon from '~icons/material-symbols/settings'
import { compactViewportQuery } from './breakpoints.ts'
import { declaration, mediaBlock, outsideMediaBlock, ownsNoStateLayer, tokenUsage, typeDeclarations, typeRoleDeclarations } from '../testing/css.ts'

const stylesheet = 'src/ui/SegmentedButton.css'
const option = '.ui-segmented__option'

const options = [
  { value: 'enough', label: 'Enough' },
  { value: 'low', label: 'Running low' },
  { value: 'out', label: 'Out' },
]

describe('SegmentedButton', () => {
  it('renders a native button per option inside a named group', () => {
    render(<SegmentedButton label="State" options={options} value="low" onChange={() => {}} />)
    expect(screen.getByRole('group', { name: 'State' })).toBeInTheDocument()
    const buttons = screen.getAllByRole('button')
    expect(buttons.map((b) => b.tagName)).toEqual(['BUTTON', 'BUTTON', 'BUTTON'])
    expect(buttons.every((b) => b.getAttribute('type') === 'button')).toBe(true)
  })

  it('exposes aria-pressed on every option, true only for the selected one', () => {
    render(<SegmentedButton label="State" options={options} value="low" onChange={() => {}} />)
    expect(screen.getByRole('button', { name: 'Enough' })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByRole('button', { name: 'Running low' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Out' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('reports the clicked option', () => {
    const onChange = vi.fn()
    render(<SegmentedButton label="State" options={options} value="low" onChange={onChange} />)
    fireEvent.click(screen.getByRole('button', { name: 'Out' }))
    expect(onChange).toHaveBeenCalledWith('out')
  })

  it('gives every option the shared state layer', () => {
    render(<SegmentedButton label="Stock" options={options} value="low" onChange={() => {}} />)
    for (const button of screen.getAllByRole('button')) expect(button).toHaveClass('ui-state-layer')
    expect(ownsNoStateLayer(stylesheet)).toBe(true)
  })

  it('is styled only from defined tokens', () => {
    const { used, undefinedTokens } = tokenUsage(stylesheet)
    expect(used.length).toBeGreaterThan(0)
    expect(undefinedTokens).toEqual([])
  })
})

describe('SegmentedButton label type', () => {
  it('is set in label-large', () => {
    expect(typeDeclarations(stylesheet, option)).toEqual(typeRoleDeclarations('label-large'))
  })
})

describe('SegmentedButton size', () => {
  it('is a 2.5rem container', () => {
    expect(declaration(stylesheet, option, 'box-sizing')).toBe('border-box')
    expect(declaration(stylesheet, option, 'height')).toBe('2.5rem')
  })

  it('extends the hit area to at least 3rem tall, centred, without changing layout', () => {
    const hitArea = `${option}::after`
    expect(declaration(stylesheet, option, 'position')).toBe('relative')
    expect(declaration(stylesheet, hitArea, 'content')).toBe("''")
    expect(declaration(stylesheet, hitArea, 'position')).toBe('absolute')
    expect(declaration(stylesheet, hitArea, 'top')).toBe('50%')
    expect(declaration(stylesheet, hitArea, 'inset-inline-start')).toBe('0')
    expect(declaration(stylesheet, hitArea, 'width')).toBe('100%')
    expect(declaration(stylesheet, hitArea, 'height')).toBe('max(100%, 3rem)')
    expect(declaration(stylesheet, hitArea, 'transform')).toBe('translateY(-50%)')
  })
})

describe('SegmentedButton check icon', () => {
  it('shows a hidden leading check on the selected segment only', () => {
    render(<SegmentedButton label="State" options={options} value="low" onChange={() => {}} />)
    const selected = screen.getByRole('button', { name: 'Running low', pressed: true })
    const icon = selected.querySelector('svg')
    expect(icon).toHaveAttribute('aria-hidden', 'true')
    expect(icon).toHaveAttribute('width', '1.125rem')
    expect(icon).toHaveAttribute('height', '1.125rem')
    expect(selected.firstElementChild).toBe(icon)
    expect(screen.getByRole('button', { name: 'Enough' }).querySelector('svg')).toBeNull()
    expect(screen.getByRole('button', { name: 'Out' }).querySelector('svg')).toBeNull()
  })

  it('centres the icon beside the label with an 8dp gap', () => {
    expect(declaration(stylesheet, option, 'display')).toBe('inline-flex')
    expect(declaration(stylesheet, option, 'align-items')).toBe('center')
    expect(declaration(stylesheet, option, 'justify-content')).toBe('center')
    expect(declaration(stylesheet, option, 'gap')).toBe('var(--md-sys-spacing-2)')
  })

  it('pads each segment 12dp inline', () => {
    expect(declaration(stylesheet, option, 'padding')).toBe('0 var(--md-sys-spacing-3)')
  })
})

describe('SegmentedButton joined edges', () => {
  it('overlaps borders and rounds the outer corners along the inline axis', () => {
    const full = 'var(--md-sys-shape-corner-full)'
    expect(declaration(stylesheet, `${option} + ${option}`, 'margin-inline-start')).toBe('-1px')
    expect(declaration(stylesheet, `${option}:first-child`, 'border-start-start-radius')).toBe(full)
    expect(declaration(stylesheet, `${option}:first-child`, 'border-end-start-radius')).toBe(full)
    expect(declaration(stylesheet, `${option}:last-child`, 'border-start-end-radius')).toBe(full)
    expect(declaration(stylesheet, `${option}:last-child`, 'border-end-end-radius')).toBe(full)
  })
})

describe('SegmentedButton fill', () => {
  const compact = compactViewportQuery

  it('marks the group only when asked', () => {
    const { rerender } = render(<SegmentedButton label="State" options={options} value="low" onChange={() => {}} />)
    expect(screen.getByRole('group')).not.toHaveClass('ui-segmented--fill')
    rerender(<SegmentedButton label="State" options={options} value="low" onChange={() => {}} fill />)
    expect(screen.getByRole('group')).toHaveClass('ui-segmented--fill')
  })

  it('below 600px spans the container, growing each segment from its content width', () => {
    const block = mediaBlock(stylesheet, compact)
    expect(block).toMatch(/\.ui-segmented--fill\s*{[^}]*display:\s*flex/)
    expect(block).toMatch(/\.ui-segmented--fill\s*{[^}]*inline-size:\s*100%/)
    expect(block).toMatch(/\.ui-segmented--fill \.ui-segmented__option\s*{[^}]*flex:\s*1 1 auto/)
  })

  it('clips a label as a last resort when the content widths exceed the container', () => {
    const block = mediaBlock(stylesheet, compact)
    expect(block).toMatch(/\.ui-segmented--fill \.ui-segmented__option\s*{[^}]*min-width:\s*0/)
    expect(block).toMatch(/\.ui-segmented--fill \.ui-segmented__label\s*{[^}]*min-width:\s*0/)
    expect(block).toMatch(/\.ui-segmented--fill \.ui-segmented__label\s*{[^}]*overflow:\s*hidden/)
    expect(block).toMatch(/\.ui-segmented--fill \.ui-segmented__label\s*{[^}]*text-overflow:\s*ellipsis/)
    expect(block).toMatch(/\.ui-segmented--fill \.ui-segmented__label\s*{[^}]*white-space:\s*nowrap/)
    render(<SegmentedButton label="State" options={options} value="low" onChange={() => {}} fill />)
    expect(screen.getByText('Running low')).toHaveClass('ui-segmented__label')
  })

  it('leaves the hugging layout untouched outside the compact query', () => {
    expect(outsideMediaBlock(stylesheet, compact)).not.toContain('--fill')
  })
})

describe('SegmentedButton icon-only', () => {
  const iconOptions = [
    { value: 'enough', label: 'Enough', icon: HomeIcon },
    { value: 'low', label: 'Running low', icon: SettingsIcon },
  ]

  it('names each button by its label, shows only the icon, and marks the selected one pressed', () => {
    render(<SegmentedButton iconOnly label="State" options={iconOptions} value="low" onChange={() => {}} />)
    const low = screen.getByRole('button', { name: 'Running low' })
    expect(low).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Enough' })).toHaveAttribute('aria-pressed', 'false')
    for (const button of screen.getAllByRole('button')) {
      expect(button.querySelectorAll('svg')).toHaveLength(1)
      expect(button.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
      expect(button).toHaveTextContent('')
    }
  })

  it('reports the clicked option', () => {
    const onChange = vi.fn()
    render(<SegmentedButton iconOnly label="State" options={iconOptions} value="low" onChange={onChange} />)
    fireEvent.click(screen.getByRole('button', { name: 'Enough' }))
    expect(onChange).toHaveBeenCalledWith('enough')
  })

  it('marks the group only when asked', () => {
    render(<SegmentedButton label="State" options={options} value="low" onChange={() => {}} />)
    expect(screen.getByRole('group')).not.toHaveClass('ui-segmented--icon-only')
  })
})

describe('SegmentedButton icon-only size', () => {
  const iconOption = `.ui-segmented--icon-only ${option}`

  it('is 48dp wide and 40dp tall with a 48dp target', () => {
    // Three boxes of 3rem + 2px/3, overlapping by the 1px margin twice, make 144dp; each segment is 48dp wide past the overlap.
    expect(declaration(stylesheet, iconOption, 'width')).toBe('calc(3rem + 2px / 3)')
    expect(declaration(stylesheet, `${option} + ${option}`, 'margin-inline-start')).toBe('-1px')
    expect(declaration(stylesheet, iconOption, 'padding')).toBe('0')
    expect(declaration(stylesheet, option, 'height')).toBe('2.5rem')
    expect(declaration(stylesheet, iconOption, 'height')).toBeUndefined()
  })

  it('keeps its width when the group fills, by opting out of the fill flex', () => {
    expect(declaration(stylesheet, iconOption, 'flex')).toBe('none')
  })
})

describe('SegmentedButton labelled icon-only', () => {
  const iconOptions = [
    { value: 'enough', label: 'Enough', icon: HomeIcon },
    { value: 'low', label: 'Running low', icon: SettingsIcon },
  ]
  const labelled = '.ui-segmented--labelled'

  it('shows each label under its icon, keeping the label as the accessible name', () => {
    render(<SegmentedButton iconOnly labelled label="State" options={iconOptions} value="low" onChange={() => {}} />)
    expect(screen.getByRole('group')).toHaveClass('ui-segmented--icon-only', 'ui-segmented--labelled')
    const low = screen.getByRole('button', { name: 'Running low' })
    expect(low).toHaveTextContent('Running low')
    expect(low.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    expect(low.querySelector('.ui-segmented__label')).not.toBeNull()
    expect(low.firstElementChild).toBe(low.querySelector('svg'))
  })

  it('is at least 48dp tall, stacking icon over label, and hugs the label in width', () => {
    expect(declaration(stylesheet, `${labelled} ${option}`, 'height')).toBe('3rem')
    expect(declaration(stylesheet, `${labelled} ${option}`, 'flex-direction')).toBe('column')
    expect(declaration(stylesheet, `${labelled} ${option}`, 'width')).toBe('auto')
    expect(declaration(stylesheet, `${labelled} ${option}`, 'min-width')).toBe('3rem')
  })
})

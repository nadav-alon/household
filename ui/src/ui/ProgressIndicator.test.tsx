import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/preact'
import { declaration, mediaBlock, outsideMediaBlock, tokenUsage } from '../testing/css.ts'
import { ProgressIndicator } from './ProgressIndicator.tsx'

afterEach(cleanup)

describe('ProgressIndicator', () => {
  it.each(['circular', 'linear'] as const)('is a named progressbar when %s', (variant) => {
    render(<ProgressIndicator variant={variant} label="Loading recipes" />)
    expect(screen.getByRole('progressbar', { name: 'Loading recipes' })).toBeInTheDocument()
  })

  it.each(['circular', 'linear'] as const)('is indeterminate when %s: it carries no value', (variant) => {
    render(<ProgressIndicator variant={variant} label="Loading" />)
    expect(screen.getByRole('progressbar')).not.toHaveAttribute('aria-valuenow')
  })
})

const css = 'src/ui/ProgressIndicator.css'

describe('ProgressIndicator styling', () => {
  it('draws a 4dp linear bar in primary on a secondary-container track', () => {
    expect(declaration(css, '.ui-progress--linear', 'height')).toBe('0.25rem')
    expect(declaration(css, '.ui-progress--linear', 'background')).toBe('var(--md-sys-color-secondary-container)')
    expect(declaration(css, '.ui-progress__bar', 'background')).toBe('var(--md-sys-color-primary)')
  })

  it('draws a circular arc in primary on a secondary-container ring, 4dp thick on a 48dp circle', () => {
    expect(declaration(css, '.ui-progress--circular', 'width')).toBe('3rem')
    expect(declaration(css, '.ui-progress__track', 'stroke')).toBe('var(--md-sys-color-secondary-container)')
    expect(declaration(css, '.ui-progress__arc', 'stroke')).toBe('var(--md-sys-color-primary)')
    expect(declaration(css, '.ui-progress__track', 'stroke-width')).toBe('4')
    expect(declaration(css, '.ui-progress__arc', 'stroke-width')).toBe('4')
  })

  it('draws the ring in a 48-unit viewBox on a 3rem square, so a 4-unit stroke is 4dp and stays inside it', () => {
    const { container } = render(<ProgressIndicator variant="circular" label="Loading" />)
    expect(declaration(css, '.ui-progress--circular', 'height')).toBe('3rem')
    expect(container.querySelector('svg')).toHaveAttribute('viewBox', '0 0 48 48')
    const circles = [...container.querySelectorAll('circle')]
    expect(circles).toHaveLength(2)
    for (const circle of circles) {
      expect(Number(circle.getAttribute('r')) + 4 / 2).toBeLessThanOrEqual(24)
    }
  })

  it('is styled only from defined tokens', () => {
    const { used, undefinedTokens } = tokenUsage(css)
    expect(used.length).toBeGreaterThan(0)
    expect(undefinedTokens).toEqual([])
  })
})

describe('ProgressIndicator motion', () => {
  it('animates both variants', () => {
    const motion = outsideMediaBlock(css, '(prefers-reduced-motion: reduce)')
    expect(motion).toMatch(/\.ui-progress__bar {[^}]*animation:[^;]*infinite/)
    expect(motion).toMatch(/\.ui-progress--circular {[^}]*animation:[^;]*infinite/)
  })

  it('stops animating under prefers-reduced-motion', () => {
    const reduced = mediaBlock(css, '(prefers-reduced-motion: reduce)')
    const rules = [...reduced.matchAll(/([^{}]+){([^}]*)}/g)].map(([, selectors, body]) => ({
      selectors: selectors!.split(',').map((s) => s.trim()),
      body: body!,
    }))
    for (const selector of ['.ui-progress__bar', '.ui-progress--circular']) {
      const stopped = rules.some((rule) => rule.selectors.includes(selector) && /animation:\s*none/.test(rule.body))
      expect(stopped, `${selector} stops animating`).toBe(true)
    }
  })
})

describe('determinate ProgressIndicator', () => {
  it('is a named progressbar carrying its value and maximum', () => {
    render(<ProgressIndicator variant="linear" label="Protein" value={40} max={150} />)
    const bar = screen.getByRole('progressbar', { name: 'Protein' })
    expect(bar).toHaveAttribute('aria-valuenow', '40')
    expect(bar).toHaveAttribute('aria-valuemax', '150')
  })

  it('fills the given fraction of the track', () => {
    const { container } = render(<ProgressIndicator variant="linear" label="Protein" value={40} max={160} />)
    expect(container.querySelector<HTMLElement>('.ui-progress__active')!.style.width).toBe('25%')
  })

  it('fills fully when the value is above the maximum', () => {
    const { container } = render(<ProgressIndicator variant="linear" label="Protein" value={200} max={150} />)
    expect(container.querySelector<HTMLElement>('.ui-progress__active')!.style.width).toBe('100%')
  })
})

describe('determinate ProgressIndicator gap and stop indicator', () => {
  it('draws the remaining track after the active indicator, and not at a full value', () => {
    const { container, rerender } = render(<ProgressIndicator variant="linear" label="P" value={40} max={100} />)
    expect(container.querySelector('.ui-progress__remaining')).not.toBeNull()
    rerender(<ProgressIndicator variant="linear" label="P" value={100} max={100} />)
    expect(container.querySelector('.ui-progress__remaining')).toBeNull()
    rerender(<ProgressIndicator variant="linear" label="P" value={150} max={100} />)
    expect(container.querySelector('.ui-progress__remaining')).toBeNull()
  })

  it('separates the active indicator from the track by 4dp, and ends the track with a 4dp primary stop', () => {
    expect(declaration(css, '.ui-progress__remaining', 'margin-inline-start')).toBe('0.25rem')
    expect(declaration(css, '.ui-progress__remaining', 'background')).toBe('var(--md-sys-color-secondary-container)')
    expect(declaration(css, '.ui-progress__remaining::after', 'width')).toBe('min(0.25rem, 100%)')
    expect(declaration(css, '.ui-progress__remaining::after', 'background')).toBe('var(--md-sys-color-primary)')
    expect(declaration(css, '.ui-progress__remaining::after', 'inset-inline-end')).toBe('0')
  })

  it('near a full value, shrinks the active indicator and caps the stop so neither overflows the track', () => {
    const { container } = render(<ProgressIndicator variant="linear" label="P" value={99} max={100} />)
    expect(container.querySelector('.ui-progress__remaining')).not.toBeNull()
    expect(declaration(css, '.ui-progress__active', 'flex')).toBe('0 1 auto')
    expect(declaration(css, '.ui-progress__active', 'min-width')).toBe('0')
    expect(declaration(css, '.ui-progress--determinate', 'overflow')).toBe('visible')
  })

  it('has no gap when nothing is filled', () => {
    const { container } = render(<ProgressIndicator variant="linear" label="P" value={0} max={100} />)
    expect(container.querySelector('.ui-progress--empty')).not.toBeNull()
    expect(declaration(css, '.ui-progress--empty .ui-progress__remaining', 'margin-inline-start')).toBe('0')
  })
})

describe('determinate ProgressIndicator over target', () => {
  it('draws the active indicator in the error colour only when exceeded', () => {
    const { container, rerender } = render(<ProgressIndicator variant="linear" label="P" value={120} max={100} />)
    expect(container.querySelector('.ui-progress--exceeded')).toBeNull()
    rerender(<ProgressIndicator variant="linear" label="P" value={120} max={100} exceeded />)
    expect(container.querySelector('.ui-progress--exceeded .ui-progress__active')).not.toBeNull()
    expect(declaration(css, '.ui-progress--exceeded .ui-progress__active', 'background')).toBe(
      'var(--md-sys-color-error)',
    )
  })
})

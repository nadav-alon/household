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
    expect(declaration(css, '.ui-progress__arc', 'stroke-width')).toBe('4')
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
    expect(reduced).toMatch(/\.ui-progress__bar,\s*\.ui-progress--circular\s*{\s*animation:\s*none;/)
  })
})

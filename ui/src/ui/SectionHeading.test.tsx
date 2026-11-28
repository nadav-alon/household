import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/preact'
import { SectionHeading } from './SectionHeading.tsx'
import { declaration, tokenUsage, typeDeclarations, typeRoleDeclarations } from '../testing/css.ts'

describe('SectionHeading', () => {
  it.each([2, 3] as const)('renders an h%i with the given text', (level) => {
    render(<SectionHeading level={level}>Grocery</SectionHeading>)
    expect(screen.getByRole('heading', { level, name: 'Grocery' })).toBeInTheDocument()
  })
})

describe('SectionHeading stylesheet', () => {
  const css = 'src/ui/SectionHeading.css'

  it('is set in title-medium', () => {
    expect(typeDeclarations(css, '.ui-section-heading')).toEqual(typeRoleDeclarations('title-medium'))
  })

  it('has its margin reset', () => {
    expect(declaration(css, '.ui-section-heading', 'margin')).toBe('0')
  })

  it('is styled only from defined tokens', () => {
    const { used, undefinedTokens } = tokenUsage(css)
    expect(used.length).toBeGreaterThan(0)
    expect(undefinedTokens).toEqual([])
  })
})

describe('SectionHeading subhead', () => {
  const css = 'src/ui/SectionHeading.css'

  it('is on-surface by default and on-surface-variant as a subhead', () => {
    expect(declaration(css, '.ui-section-heading', 'color')).toBe('var(--md-sys-color-on-surface)')
    expect(declaration(css, '.ui-section-heading--subhead', 'color')).toBe('var(--md-sys-color-on-surface-variant)')
  })

  it('applies the subhead class only when asked', () => {
    render(
      <>
        <SectionHeading level={2}>Grocery</SectionHeading>
        <SectionHeading level={3} subhead>
          Pending invites
        </SectionHeading>
      </>,
    )
    expect(screen.getByRole('heading', { name: 'Grocery' })).not.toHaveClass('ui-section-heading--subhead')
    expect(screen.getByRole('heading', { name: 'Pending invites' })).toHaveClass('ui-section-heading--subhead')
  })
})

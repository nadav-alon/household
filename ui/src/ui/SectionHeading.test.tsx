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

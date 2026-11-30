import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/preact'
import { SectionHeading } from './SectionHeading.tsx'
import { declaration, tokenUsage, typeDeclarations, typeRoleDeclarations } from '../testing/css.ts'

const css = 'src/ui/SectionHeading.css'

describe('SectionHeading', () => {
  it.each([2, 3] as const)('renders an h%i with the given text', (level) => {
    render(<SectionHeading level={level}>Grocery</SectionHeading>)
    expect(screen.getByRole('heading', { level, name: 'Grocery' })).toBeInTheDocument()
  })

  it('puts the id on the heading so a region can be labelled by it', () => {
    render(
      <section aria-labelledby="foods">
        <SectionHeading level={2} id="foods">
          Foods
        </SectionHeading>
      </section>,
    )
    expect(screen.getByRole('region', { name: 'Foods' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Foods' })).toHaveAttribute('id', 'foods')
  })
})

describe('SectionHeading children', () => {
  it('renders element children inside the heading', () => {
    render(
      <SectionHeading level={2}>
        Lunch <span data-testid="count">3</span>
      </SectionHeading>,
    )
    expect(screen.getByRole('heading', { level: 2 })).toContainElement(screen.getByTestId('count'))
    expect(screen.getByRole('heading', { name: 'Lunch 3' })).toBeInTheDocument()
  })
})

describe('SectionHeading stylesheet', () => {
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

describe('SectionHeading colour', () => {
  it('is on-surface by default and on-surface-variant as a subhead', () => {
    expect(declaration(css, '.ui-section-heading', 'color')).toBe('var(--md-sys-color-on-surface)')
    expect(declaration(css, '.ui-section-heading--subhead', 'color')).toBe('var(--md-sys-color-on-surface-variant)')
  })

  it('declares the subhead rule after the base rule so its colour wins at equal specificity', () => {
    const source = readFileSync(css, 'utf8')
    expect(source.indexOf('.ui-section-heading--subhead {')).toBeGreaterThan(source.indexOf('.ui-section-heading {'))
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

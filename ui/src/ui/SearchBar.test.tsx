import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/preact'
import { SearchBar } from './SearchBar.tsx'
import { declaration, tokenUsage, typeDeclarations, typeRoleDeclarations } from '../testing/css.ts'

describe('SearchBar', () => {
  it('is a search input named by its label, with the label as the hint', () => {
    render(<SearchBar label="Search items" value="" onChange={() => {}} />)
    const input = screen.getByRole('searchbox', { name: 'Search items' })
    expect(input).toHaveAttribute('type', 'search')
    expect(input).toHaveAttribute('placeholder', 'Search items')
  })

  it('has a leading search icon hidden from assistive tech', () => {
    const { container } = render(<SearchBar label="Search items" value="" onChange={() => {}} />)
    const icon = container.querySelector('svg')
    expect(icon).toHaveAttribute('aria-hidden', 'true')
    expect(container.querySelector('.ui-search-bar__icon')).toContainElement(icon as SVGElement)
  })

  it('shows the value and reports edits', () => {
    const onChange = vi.fn()
    render(<SearchBar label="Search items" value="milk" onChange={onChange} />)
    const input = screen.getByRole('searchbox', { name: 'Search items' })
    expect(input).toHaveValue('milk')

    fireEvent.input(input, { target: { value: 'oat milk' } })

    expect(onChange).toHaveBeenCalledWith('oat milk')
  })
})

const stylesheet = 'src/ui/SearchBar.css'

describe('SearchBar container', () => {
  it('is 3.5rem tall, fully rounded, on surface-container-high', () => {
    expect(declaration(stylesheet, '.ui-search-bar', 'height')).toBe('3.5rem')
    expect(declaration(stylesheet, '.ui-search-bar', 'border-radius')).toBe('var(--md-sys-shape-corner-full)')
    expect(declaration(stylesheet, '.ui-search-bar', 'background')).toBe('var(--md-sys-color-surface-container-high)')
  })

  it('sets the input in body-large, on-surface, with the hint in on-surface-variant', () => {
    const input = '.ui-search-bar__input'
    expect(typeDeclarations(stylesheet, input)).toEqual(typeRoleDeclarations('body-large'))
    expect(declaration(stylesheet, input, 'color')).toBe('var(--md-sys-color-on-surface)')
    expect(declaration(stylesheet, `${input}::placeholder`, 'color')).toBe('var(--md-sys-color-on-surface-variant)')
  })

  it('draws the leading icon in on-surface-variant', () => {
    expect(declaration(stylesheet, '.ui-search-bar__icon', 'color')).toBe('var(--md-sys-color-on-surface-variant)')
  })

  it('is styled only from defined tokens', () => {
    const { used, undefinedTokens } = tokenUsage(stylesheet)
    expect(used.length).toBeGreaterThan(0)
    expect(undefinedTokens).toEqual([])
  })
})

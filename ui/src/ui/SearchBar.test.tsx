import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/preact'
import { SearchBar } from './SearchBar.tsx'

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

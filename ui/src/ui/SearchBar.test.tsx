import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/preact'
import { useState } from 'preact/hooks'
import { SearchBar } from './SearchBar.tsx'
import { Dialog } from './Dialog.tsx'
import { stubModalDialog, teardownDialogs } from '../testing/dialog.ts'
import { declaration, tokenUsage, typeDeclarations, typeRoleDeclarations } from '../testing/css.ts'

function renderBar({ value = '', onChange = () => {} }: { value?: string; onChange?: (value: string) => void } = {}) {
  return render(<SearchBar label="Search items" value={value} onChange={onChange} />)
}

describe('SearchBar', () => {
  it('is a search input named by its label, with the label as the hint', () => {
    renderBar()
    const input = screen.getByRole('searchbox', { name: 'Search items' })
    expect(input).toHaveAttribute('type', 'search')
    expect(input).toHaveAttribute('placeholder', 'Search items')
  })

  it('has a leading search icon hidden from assistive tech', () => {
    const { container } = renderBar()
    const icon = container.querySelector('svg')
    expect(icon).toHaveAttribute('aria-hidden', 'true')
    expect(container.querySelector('.ui-search-bar__icon')).toContainElement(icon as SVGElement)
  })

  it('shows the value and reports edits', () => {
    const onChange = vi.fn()
    renderBar({ value: 'milk', onChange })
    const input = screen.getByRole('searchbox', { name: 'Search items' })
    expect(input).toHaveValue('milk')

    fireEvent.input(input, { target: { value: 'oat milk' } })

    expect(onChange).toHaveBeenCalledWith('oat milk')
  })
})

const stylesheet = 'src/ui/SearchBar.css'

beforeEach(stubModalDialog)

afterEach(teardownDialogs)

describe('SearchBar container', () => {
  it('is 3.5rem tall, fully rounded, on surface-container-high', () => {
    expect(declaration(stylesheet, '.ui-search-bar', 'height')).toBe('3.5rem')
    expect(declaration(stylesheet, '.ui-search-bar', 'border-radius')).toBe('var(--md-sys-shape-corner-full)')
    expect(declaration(stylesheet, '.ui-search-bar', 'background')).toBe('var(--md-sys-color-surface-container-high)')
  })

  it('is on surface-container-highest inside a dialog, so it stands off the dialog surface', () => {
    expect(declaration(stylesheet, '.ui-dialog .ui-search-bar', 'background')).toBe('var(--md-sys-color-surface-container-highest)')
  })

  it('sits one step above the dialog surface, and a Dialog wraps its children in .ui-dialog', () => {
    expect(declaration('src/ui/Dialog.css', '.ui-dialog', 'background')).toBe('var(--md-sys-color-surface-container-high)')
    render(
      <Dialog open title="Find" onClose={() => {}}>
        <SearchBar label="Search items" value="" onChange={() => {}} />
      </Dialog>,
    )
    expect(screen.getByRole('searchbox', { hidden: true }).closest('.ui-dialog')).not.toBeNull()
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

  it('keeps the trailing clear button 4dp from the end edge', () => {
    expect(declaration(stylesheet, '.ui-search-bar:has(.ui-icon-button)', 'padding-inline-end')).toBe('var(--md-sys-spacing-1)')
  })

  it('draws no outline of its own on the focused input', () => {
    expect(declaration(stylesheet, '.ui-search-bar__input:focus-visible', 'outline')).toBe('none')
  })

  it('shows focus on the rounded container only while its input has focus, not for the clear button', () => {
    expect(declaration(stylesheet, '.ui-search-bar', 'outline')).toBeUndefined()
    expect(declaration(stylesheet, '.ui-search-bar:focus-within', 'outline')).toBeUndefined()
    expect(declaration(stylesheet, '.ui-search-bar:has(.ui-icon-button:focus-visible)', 'outline')).toBeUndefined()
    expect(declaration(stylesheet, '.ui-search-bar:has(.ui-search-bar__input:focus-visible)', 'outline')).toBe('2px solid var(--md-sys-color-primary)')
    expect(declaration(stylesheet, '.ui-search-bar:has(.ui-search-bar__input:focus-visible)', 'outline-offset')).toBe('2px')
  })

  it('is styled only from defined tokens', () => {
    const { used, undefinedTokens } = tokenUsage(stylesheet)
    expect(used.length).toBeGreaterThan(0)
    expect(undefinedTokens).toEqual([])
  })
})

describe('SearchBar clear button', () => {
  it('hides the native cancel button', () => {
    expect(declaration(stylesheet, '.ui-search-bar__input::-webkit-search-cancel-button', 'display')).toBe('none')
  })

  it('is absent while the field is empty and present once it holds text', () => {
    const { rerender } = renderBar()
    expect(screen.queryByRole('button', { name: 'Clear search' })).toBeNull()

    rerender(<SearchBar label="Search items" value="milk" onChange={() => {}} />)

    expect(screen.getByRole('button', { name: 'Clear search' })).toBeInTheDocument()
  })

  it('reports an empty value and keeps focus in the input', () => {
    const onChange = vi.fn()
    renderBar({ value: 'milk', onChange })

    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }))

    expect(onChange).toHaveBeenCalledWith('')
    expect(screen.getByRole('searchbox')).toHaveFocus()
  })

  it('keeps focus in the input when the parent re-renders to empty and the button unmounts', () => {
    function Stateful() {
      const [value, setValue] = useState('milk')
      return <SearchBar label="Search items" value={value} onChange={setValue} />
    }
    render(<Stateful />)

    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }))

    expect(screen.queryByRole('button', { name: 'Clear search' })).toBeNull()
    expect(screen.getByRole('searchbox')).toHaveValue('')
    expect(screen.getByRole('searchbox')).toHaveFocus()
  })
})

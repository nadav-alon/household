import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/preact'
import HomeIcon from '~icons/material-symbols/home-outline'
import { IconButton } from './IconButton.tsx'
import { ownsNoStateLayer, read, tokenUsage } from '../testing/css.ts'

describe('IconButton', () => {
  it('renders a native button named by its label, with a decorative icon', () => {
    const { container } = render(<IconButton symbol={HomeIcon} label="Home" />)
    const button = screen.getByRole('button', { name: 'Home' })
    expect(button.tagName).toBe('BUTTON')
    expect(button).toHaveAttribute('type', 'button')
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  })

  it('defaults its title to its label and leaves aria-label unchanged', () => {
    render(<IconButton symbol={HomeIcon} label="Home" />)
    const button = screen.getByRole('button', { name: 'Home' })
    expect(button).toHaveAttribute('title', 'Home')
    expect(button).toHaveAttribute('aria-label', 'Home')
  })

  it("renders a caller's own title instead of the label", () => {
    render(<IconButton symbol={HomeIcon} label="Home" title="Go home" />)
    const button = screen.getByRole('button', { name: 'Home' })
    expect(button).toHaveAttribute('title', 'Go home')
    expect(button).toHaveAttribute('aria-label', 'Home')
  })

  it('keeps native click and disabled behaviour', () => {
    const onClick = vi.fn()
    const { rerender } = render(<IconButton symbol={HomeIcon} label="Home" onClick={onClick} />)
    fireEvent.click(screen.getByRole('button'))
    expect(onClick).toHaveBeenCalledOnce()
    rerender(<IconButton symbol={HomeIcon} label="Home" disabled />)
    expect(screen.getByRole('button')).toBeDisabled()
  })

  it('keeps the shared state layer off while disabled: a native :disabled button, which the recipe excludes', () => {
    render(<IconButton symbol={HomeIcon} label="Home" disabled />)
    const button = screen.getByRole('button')
    expect(button).toBeDisabled()
    expect(button).toHaveClass('ui-state-layer')
    expect(read('src/ui/stateLayer.css')).toContain(':not(:disabled, [aria-disabled="true"])')
  })

  it('shows the shared state layer', () => {
    render(<IconButton symbol={HomeIcon} label="Home" />)
    expect(screen.getByRole('button')).toHaveClass('ui-state-layer')
    expect(ownsNoStateLayer('src/ui/IconButton.css')).toBe(true)
  })

  it('is styled only from defined tokens', () => {
    const { used, undefinedTokens } = tokenUsage('src/ui/IconButton.css')
    expect(used.length).toBeGreaterThan(0)
    expect(undefinedTokens).toEqual([])
  })
})

import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/preact'
import { Switch } from './Switch.tsx'

describe('Switch', () => {
  it('is a checkbox with role switch, named by its label', () => {
    render(<Switch label="Sync" />)
    const control = screen.getByRole('switch', { name: 'Sync' })
    expect(control).toHaveAttribute('type', 'checkbox')
  })

  it('is named by its aria-label when it has no label, and renders no label element', () => {
    const { container } = render(<Switch aria-label="Sync" />)
    expect(screen.getByRole('switch', { name: 'Sync' })).toBeInTheDocument()
    expect(container.querySelector('label')).toBeNull()
  })

  it('passes checked and disabled through', () => {
    render(<Switch aria-label="Sync" checked disabled />)
    const control = screen.getByRole('switch', { name: 'Sync' })
    expect(control).toBeChecked()
    expect(control).toBeDisabled()
  })

  it('toggles from its label and reports the change through onChange', () => {
    const onChange = vi.fn()
    render(<Switch label="Sync" onChange={onChange} />)

    fireEvent.click(screen.getByText('Sync'))

    expect(screen.getByRole('switch')).toBeChecked()
    expect(onChange).toHaveBeenCalledOnce()
  })
})

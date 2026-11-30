import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/preact'
import { Menu, type MenuItem } from './Menu.tsx'

const noop = () => {}
const recipes = [
  { label: 'Tomato jam', onSelect: noop },
  { label: 'Pesto', onSelect: noop },
]

function renderMenu(items: MenuItem[] = recipes) {
  return render(
    <Menu label="Recipe" items={items} trigger={(props) => <button type="button" {...props}>Recipe</button>} />,
  )
}

describe('Menu', () => {
  it('is closed until its trigger is pressed, and the trigger reports whether it is expanded', () => {
    renderMenu()
    const trigger = screen.getByRole('button', { name: 'Recipe' })
    expect(trigger).toHaveAttribute('aria-haspopup', 'menu')
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()

    fireEvent.click(trigger)
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('menu', { name: 'Recipe' })).toBeInTheDocument()
    expect(trigger).toHaveAttribute('aria-controls', screen.getByRole('menu').id)

    fireEvent.click(trigger)
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
  })

  it('lists its items as menu items', () => {
    renderMenu()
    fireEvent.click(screen.getByRole('button', { name: 'Recipe' }))
    expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual(['Tomato jam', 'Pesto'])
  })

  it('calls the chosen item\'s handler once and closes', () => {
    const onSelect = vi.fn()
    renderMenu([{ label: 'Tomato jam', onSelect }, { label: 'Pesto', onSelect: noop }])
    fireEvent.click(screen.getByRole('button', { name: 'Recipe' }))

    fireEvent.click(screen.getByRole('menuitem', { name: 'Tomato jam' }))

    expect(onSelect).toHaveBeenCalledOnce()
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Recipe' })).toHaveAttribute('aria-expanded', 'false')
  })

  it('announces a selected item as checked, and an unselected choice as not', () => {
    renderMenu([{ label: 'Tomato jam', onSelect: noop, selected: true }, { label: 'Pesto', onSelect: noop, selected: false }])
    fireEvent.click(screen.getByRole('button', { name: 'Recipe' }))

    expect(screen.getByRole('menuitemradio', { name: 'Tomato jam', checked: true })).toBeInTheDocument()
    expect(screen.getByRole('menuitemradio', { name: 'Pesto', checked: false })).toBeInTheDocument()
  })
})

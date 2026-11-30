import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/preact'
import { Menu } from './Menu.tsx'

const noop = () => {}
const recipes = [
  { label: 'Tomato jam', onSelect: noop },
  { label: 'Pesto', onSelect: noop },
]

function renderMenu(items = recipes) {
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
})

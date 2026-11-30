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

  it('closes on Escape and returns focus to the trigger', () => {
    render(
      <>
        <Menu label="Recipe" items={recipes} trigger={(props) => <button type="button" {...props}>Recipe</button>} />
        <button type="button">Elsewhere</button>
      </>,
    )
    const trigger = screen.getByRole('button', { name: 'Recipe' })
    fireEvent.click(trigger)

    fireEvent.keyDown(screen.getByRole('menuitem', { name: 'Pesto' }), { key: 'Escape' })

    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()
  })

  it('closes on a press outside it and returns focus to the trigger, but not on a press inside', () => {
    render(
      <>
        <Menu label="Recipe" items={recipes} trigger={(props) => <button type="button" {...props}>Recipe</button>} />
        <button type="button">Elsewhere</button>
      </>,
    )
    const trigger = screen.getByRole('button', { name: 'Recipe' })
    fireEvent.click(trigger)

    fireEvent.pointerDown(screen.getByRole('menu'))
    expect(screen.getByRole('menu')).toBeInTheDocument()

    fireEvent.pointerDown(screen.getByRole('button', { name: 'Elsewhere' }))
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()
  })

  it('returns focus to the trigger after an item is chosen', () => {
    renderMenu()
    fireEvent.click(screen.getByRole('button', { name: 'Recipe' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Pesto' }))
    expect(screen.getByRole('button', { name: 'Recipe' })).toHaveFocus()
  })

  it('moves focus into the menu on opening: to the selected item, else the first', () => {
    const { unmount } = renderMenu()
    fireEvent.click(screen.getByRole('button', { name: 'Recipe' }))
    expect(screen.getByRole('menuitem', { name: 'Tomato jam' })).toHaveFocus()
    unmount()

    renderMenu([{ label: 'Tomato jam', onSelect: noop, selected: false }, { label: 'Pesto', onSelect: noop, selected: true }])
    fireEvent.click(screen.getByRole('button', { name: 'Recipe' }))
    expect(screen.getByRole('menuitemradio', { name: 'Pesto' })).toHaveFocus()
  })

  it('moves focus between items with the arrow keys, wrapping at either end, and Home and End', () => {
    renderMenu([...recipes, { label: 'Ratatouille', onSelect: noop }])
    fireEvent.click(screen.getByRole('button', { name: 'Recipe' }))
    const [first, second, third] = screen.getAllByRole('menuitem')

    fireEvent.keyDown(first!, { key: 'ArrowDown' })
    expect(second).toHaveFocus()
    fireEvent.keyDown(second!, { key: 'ArrowDown' })
    expect(third).toHaveFocus()
    fireEvent.keyDown(third!, { key: 'ArrowDown' })
    expect(first).toHaveFocus()
    fireEvent.keyDown(first!, { key: 'ArrowUp' })
    expect(third).toHaveFocus()
    fireEvent.keyDown(third!, { key: 'Home' })
    expect(first).toHaveFocus()
    fireEvent.keyDown(first!, { key: 'End' })
    expect(third).toHaveFocus()
  })

  it('announces a selected item as checked, and an unselected choice as not', () => {
    renderMenu([{ label: 'Tomato jam', onSelect: noop, selected: true }, { label: 'Pesto', onSelect: noop, selected: false }])
    fireEvent.click(screen.getByRole('button', { name: 'Recipe' }))

    expect(screen.getByRole('menuitemradio', { name: 'Tomato jam', checked: true })).toBeInTheDocument()
    expect(screen.getByRole('menuitemradio', { name: 'Pesto', checked: false })).toBeInTheDocument()
  })
})

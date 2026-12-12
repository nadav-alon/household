import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/preact'
import { Menu, type MenuItem } from './Menu.tsx'
import { declaration, ownsNoStateLayer, tokenUsage, typeDeclarations, typeRoleDeclarations } from '../testing/css.ts'

const stylesheet = 'src/ui/Menu.css'
const noop = () => {}
const recipes = [
  { label: 'Tomato jam', onSelect: noop },
  { label: 'Pesto', onSelect: noop },
]

/** Renders the Menu beside a focusable control and some plain text, for presses outside it. */
function renderMenu(items: MenuItem[] = recipes) {
  return render(
    <>
      <Menu label="Recipe" items={items} trigger={(props) => <button type="button" {...props}>Recipe</button>} />
      <button type="button">Elsewhere</button>
      <p>Plain text</p>
    </>,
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

  it('lists items that share a label, each its own button', () => {
    const first = vi.fn()
    const second = vi.fn()
    renderMenu([{ label: 'Pesto', onSelect: first }, { label: 'Pesto', onSelect: second }])
    fireEvent.click(screen.getByRole('button', { name: 'Recipe' }))
    const items = screen.getAllByRole('menuitem', { name: 'Pesto' })
    expect(items).toHaveLength(2)

    fireEvent.click(items[1]!)
    expect(first).not.toHaveBeenCalled()
    expect(second).toHaveBeenCalledOnce()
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
    renderMenu()
    const trigger = screen.getByRole('button', { name: 'Recipe' })
    fireEvent.click(trigger)

    fireEvent.keyDown(screen.getByRole('menuitem', { name: 'Pesto' }), { key: 'Escape' })

    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()
  })

  it('closes on a press outside it, but not on a press inside', () => {
    renderMenu()
    fireEvent.click(screen.getByRole('button', { name: 'Recipe' }))

    fireEvent.pointerDown(screen.getByRole('menu'))
    expect(screen.getByRole('menu')).toBeInTheDocument()

    fireEvent.pointerDown(screen.getByRole('button', { name: 'Elsewhere' }))
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  it('returns focus to the trigger after a press outside on something that takes no focus', async () => {
    renderMenu()
    const trigger = screen.getByRole('button', { name: 'Recipe' })
    fireEvent.click(trigger)

    fireEvent.pointerDown(screen.getByText('Plain text'))
    // A browser's mousedown then drops focus onto the page.
    ;(document.activeElement as HTMLElement).blur()

    await waitFor(() => expect(trigger).toHaveFocus())
  })

  it('leaves focus with the control a press outside lands on', async () => {
    renderMenu()
    fireEvent.click(screen.getByRole('button', { name: 'Recipe' }))
    const elsewhere = screen.getByRole('button', { name: 'Elsewhere' })

    fireEvent.pointerDown(elsewhere)
    // A browser's mousedown then focuses what was pressed.
    elsewhere.focus()
    await new Promise((resolve) => setTimeout(resolve, 10))

    expect(elsewhere).toHaveFocus()
  })

  it('returns focus to the trigger even when it was opened without taking focus itself', () => {
    renderMenu()
    // Safari leaves a clicked button unfocused: the opener is the trigger that was clicked, not whatever had focus.
    screen.getByRole('button', { name: 'Elsewhere' }).focus()
    const trigger = screen.getByRole('button', { name: 'Recipe' })
    fireEvent.click(trigger)
    fireEvent.keyDown(screen.getByRole('menuitem', { name: 'Pesto' }), { key: 'Escape' })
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

describe('Menu surface', () => {
  it('floats over the content, fixed to the viewport, out of the page flow', () => {
    expect(declaration(stylesheet, '.ui-menu', 'position')).toBe('fixed')
  })

  it('is drawn above the shell bars', () => {
    const menu = Number(declaration(stylesheet, '.ui-menu', 'z-index'))
    expect(menu).toBeGreaterThan(Number(declaration('src/shell/Navigation.css', '.shell-navigation', 'z-index')))
    expect(menu).toBeGreaterThan(Number(declaration('src/shell/TopAppBar.css', '.shell-top-bar', 'z-index')))
  })

  it('names the check size once: the check and the unselected indent both read it', () => {
    expect(declaration(stylesheet, '.ui-menu', '--ui-menu-check-size')).toBe('1.125rem')
    expect(declaration(stylesheet, '.ui-menu__item[role=\'menuitemradio\'][aria-checked=\'false\']', 'padding-inline-start')).toContain('var(--ui-menu-check-size)')
    renderMenu([{ label: 'Tomato jam', onSelect: noop, selected: true }])
    fireEvent.click(screen.getByRole('button', { name: 'Recipe' }))
    expect(screen.getByRole('menuitemradio').querySelector('svg')).toHaveAttribute('width', 'var(--ui-menu-check-size)')
  })

  it('is surface-container with level 2 elevation and 4dp corners', () => {
    expect(declaration(stylesheet, '.ui-menu', 'background-color')).toBe('var(--md-sys-color-surface-container)')
    expect(declaration(stylesheet, '.ui-menu', 'box-shadow')).toBe('var(--md-sys-elevation-level2)')
    expect(declaration(stylesheet, '.ui-menu', 'border-radius')).toBe('var(--md-sys-shape-corner-extra-small)')
  })

  it('has items 48dp tall, set in label-large', () => {
    expect(declaration(stylesheet, '.ui-menu__item', 'height')).toBe('3rem')
    expect(typeDeclarations(stylesheet, '.ui-menu__item')).toEqual(typeRoleDeclarations('label-large'))
  })

  it('shows the shared state layer on its items', () => {
    renderMenu()
    fireEvent.click(screen.getByRole('button', { name: 'Recipe' }))
    for (const item of screen.getAllByRole('menuitem')) expect(item).toHaveClass('ui-state-layer')
    expect(ownsNoStateLayer(stylesheet)).toBe(true)
  })

  it('is styled only from defined tokens', () => {
    const { used, undefinedTokens } = tokenUsage(stylesheet)
    expect(used.length).toBeGreaterThan(0)
    expect(undefinedTokens).toEqual([])
  })
})

describe('Menu placement', () => {
  const viewportWidth = 400
  const anchorHeight = 32
  const anchorWidth = 80

  /** Lays the anchor and the menu out in a 400-wide viewport, the menu sitting where its inline `top` and `left` put it, as `position: fixed` would, and as tall as its `max-block-size` allows. */
  function layOut({ anchorTop = 100, anchorLeft = 0, menuHeight = 96, menuWidth = 100 } = {}) {
    vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(viewportWidth)
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const rect = (top: number, height: number, left: number, width: number) =>
        ({ top, bottom: top + height, left, right: left + width, height, width }) as DOMRect
      if (this.classList.contains('ui-menu-anchor')) return rect(anchorTop, anchorHeight, anchorLeft, anchorWidth)
      if (this.classList.contains('ui-menu')) {
        const cap = parseFloat(this.style.maxBlockSize)
        return rect(parseFloat(this.style.top) || 0, Number.isNaN(cap) ? menuHeight : Math.min(menuHeight, cap), parseFloat(this.style.left) || 0, menuWidth)
      }
      return rect(0, 0, 0, 0)
    })
  }

  function open() {
    renderMenu()
    fireEvent.click(screen.getByRole('button', { name: 'Recipe' }))
    return screen.getByRole('menu')
  }

  afterEach(() => vi.restoreAllMocks())

  it('opens below the trigger, at its start edge, when it fits', () => {
    layOut()
    const menu = open()
    expect(menu.style.top).toBe(`${100 + anchorHeight}px`)
    expect(menu.style.left).toBe('0px')
    expect(menu.style.maxBlockSize).toBe('')
  })

  it('opens above the trigger near the bottom of the viewport, and below again on the next opening when it fits', () => {
    layOut({ anchorTop: window.innerHeight - 40 })
    renderMenu()
    const trigger = screen.getByRole('button', { name: 'Recipe' })
    fireEvent.click(trigger)
    expect(screen.getByRole('menu').style.top).toBe(`${window.innerHeight - 40 - 96}px`)

    fireEvent.click(trigger)
    layOut()
    fireEvent.click(trigger)
    expect(screen.getByRole('menu').style.top).toBe(`${100 + anchorHeight}px`)
  })

  it('stays fully on screen when it fits neither below nor above: it opens on the side with more room and scrolls within it', () => {
    layOut({ anchorTop: window.innerHeight - 100, menuHeight: window.innerHeight })
    const menu = open()
    expect(menu.style.top).toBe(`${window.innerHeight - 100 - (window.innerHeight - 100)}px`)
    expect(menu.style.maxBlockSize).toBe(`${window.innerHeight - 100}px`)
    expect(declaration(stylesheet, '.ui-menu', 'overflow-y')).toBe('auto')

    cleanup()
    layOut({ anchorTop: 60, menuHeight: window.innerHeight })
    const below = open()
    expect(below.style.top).toBe(`${60 + anchorHeight}px`)
    expect(below.style.maxBlockSize).toBe(`${window.innerHeight - 60 - anchorHeight}px`)
  })

  it('is placed in viewport coordinates against the trigger, so a clipping ancestor cannot cut it off, and follows it when the page scrolls', () => {
    layOut({ anchorTop: 100, anchorLeft: 20 })
    const menu = open()
    expect(menu.style.top).toBe(`${100 + anchorHeight}px`)
    expect(menu.style.left).toBe('20px')

    layOut({ anchorTop: 140, anchorLeft: 20 })
    fireEvent.scroll(document)
    expect(screen.getByRole('menu').style.top).toBe(`${140 + anchorHeight}px`)
  })

  it('keeps an above, end-aligned, height-capped placement when the page scrolls with the trigger unmoved', () => {
    layOut({ anchorTop: window.innerHeight - 100, anchorLeft: viewportWidth - 90, menuHeight: window.innerHeight })
    const menu = open()
    const placed = { top: menu.style.top, left: menu.style.left, maxBlockSize: menu.style.maxBlockSize }
    expect(placed).toEqual({ top: '0px', left: `${viewportWidth - 90 + anchorWidth - 100}px`, maxBlockSize: `${window.innerHeight - 100}px` })

    fireEvent.scroll(document)
    fireEvent.scroll(document)
    expect({ top: menu.style.top, left: menu.style.left, maxBlockSize: menu.style.maxBlockSize }).toEqual(placed)
  })

  it('aligns to the trigger\'s end edge when it would run off the inline end of the viewport', () => {
    layOut({ anchorLeft: viewportWidth - 90 })
    expect(open().style.left).toBe(`${viewportWidth - 90 + anchorWidth - 100}px`)
  })

  it('stays at the start edge when it just fits the inline end of the viewport', () => {
    layOut({ anchorLeft: viewportWidth - 100 })
    expect(open().style.left).toBe(`${viewportWidth - 100}px`)
  })

  it('stays at the start edge when the end edge would run off the other side', () => {
    layOut({ anchorLeft: 350, menuWidth: 500 })
    expect(open().style.left).toBe('350px')
  })

  it('aligns to the end edge in a right-to-left page when the menu would run off the left of the viewport', () => {
    layOut({ anchorLeft: 20, menuWidth: 150 })
    const computed = window.getComputedStyle
    vi.spyOn(window, 'getComputedStyle').mockImplementation((element, pseudo) =>
      element.classList.contains('ui-menu-anchor') ? ({ direction: 'rtl' } as CSSStyleDeclaration) : computed(element, pseudo))
    expect(open().style.left).toBe('20px')
  })
})

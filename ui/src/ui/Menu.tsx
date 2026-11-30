import type { ComponentChildren } from 'preact'
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import CheckIcon from '~icons/material-symbols/check'
import { Icon } from './Icon.tsx'
import { useUniqueId } from './useUniqueId.ts'
import './stateLayer.css'
import './Menu.css'

/** What a trigger must spread onto the button that opens the Menu. */
export interface MenuTriggerProps {
  onClick: () => void
  'aria-haspopup': 'menu'
  'aria-expanded': boolean
  'aria-controls': string
}

export interface MenuItem {
  label: string
  /** Called once when the item is chosen; the Menu then closes. */
  onSelect: () => void
  /** Marks the item as the current choice: it is announced as checked and shows a leading check. Leave it out for an item that is not a choice. */
  selected?: boolean
}

export interface MenuProps {
  /** Accessible name of the menu. */
  label: string
  items: MenuItem[]
  /** Renders the control that opens the Menu; spread the given props onto its button. */
  trigger: (props: MenuTriggerProps) => ComponentChildren
}

const defaultPlacement = { above: false, end: false }

/** A menu drawn over the content, anchored to the control `trigger` renders; opening or closing it moves nothing else on the page. */
export function Menu({ label, items, trigger }: MenuProps) {
  const [open, setOpen] = useState(false)
  const [placement, setPlacement] = useState(defaultPlacement)
  const menuId = useUniqueId()
  const anchorRef = useRef<HTMLDivElement>(null)

  /** Closes the Menu and hands focus back to the control that opened it. */
  const close = () => {
    setOpen(false)
    anchorRef.current?.querySelector<HTMLElement>('[aria-haspopup="menu"]')?.focus()
  }

  const menuRef = useRef<HTMLDivElement>(null)
  const itemElements = () => [...(menuRef.current?.querySelectorAll<HTMLElement>('.ui-menu__item') ?? [])]
  /** Focuses the item at `index`, counted from the end when negative and wrapping past either end. */
  const focusItem = (index: number) => {
    const elements = itemElements()
    elements[(index + elements.length) % elements.length]?.focus()
  }

  // Measured before paint, from the menu's default placement below the trigger and at its start edge: it flips above the trigger,
  // or to the trigger's end edge, only where that placement would leave part of it off screen and the other has room.
  useLayoutEffect(() => {
    const menu = menuRef.current
    const anchor = anchorRef.current
    if (!open || !menu || !anchor) return
    const menuBox = menu.getBoundingClientRect()
    const anchorBox = anchor.getBoundingClientRect()
    const rtl = getComputedStyle(anchor).direction === 'rtl'
    const overflowsStart = rtl ? menuBox.left < 0 : menuBox.right > document.documentElement.clientWidth
    const above = menuBox.bottom > window.innerHeight && anchorBox.top - menuBox.height >= 0
    setPlacement({ above, end: overflowsStart })
  }, [open])

  // Each opening measures the default placement afresh.
  useEffect(() => {
    if (!open) setPlacement(defaultPlacement)
  }, [open])

  // Opening moves focus into the menu: onto the selected item, else the first.
  useEffect(() => {
    if (open) focusItem(Math.max(0, items.findIndex((item) => item.selected)))
  }, [open])

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      if (!anchorRef.current?.contains(event.target as Node)) close()
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [open])

  return (
    <div
      class="ui-menu-anchor"
      ref={anchorRef}
      onKeyDown={(event) => {
        if (!open) return
        if (event.key === 'Escape') {
          event.stopPropagation()
          close()
          return
        }
        const current = itemElements().indexOf(document.activeElement as HTMLElement)
        if (event.key === 'ArrowDown') focusItem(current + 1)
        else if (event.key === 'ArrowUp') focusItem(current < 0 ? -1 : current - 1)
        else if (event.key === 'Home') focusItem(0)
        else if (event.key === 'End') focusItem(-1)
        else return
        event.preventDefault()
      }}
    >
      {trigger({
        onClick: () => setOpen(!open),
        'aria-haspopup': 'menu',
        'aria-expanded': open,
        'aria-controls': menuId,
      })}
      {open && (
        <div class={['ui-menu', placement.above && 'ui-menu--above', placement.end && 'ui-menu--end'].filter(Boolean).join(' ')}
          ref={menuRef} role="menu" id={menuId} aria-label={label}>
          {items.map((item) => (
            <button
              type="button"
              role={item.selected === undefined ? 'menuitem' : 'menuitemradio'}
              aria-checked={item.selected}
              class="ui-menu__item ui-state-layer"
              key={item.label}
              onClick={() => {
                close()
                item.onSelect()
              }}
            >
              {item.selected && <Icon symbol={CheckIcon} size="1.125rem" />}
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

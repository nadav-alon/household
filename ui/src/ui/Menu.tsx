import type { ComponentChildren } from 'preact'
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import CheckIcon from '~icons/material-symbols/check'
import { Icon } from './Icon.tsx'
import { useUniqueId } from './useUniqueId.ts'
import './stateLayer.css'
import './Menu.css'

/** What a trigger must spread onto the button that opens the Menu. */
export interface MenuTriggerProps {
  onClick: (event: Event) => void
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

const focusable = 'a[href], button, input, select, textarea, summary, [tabindex], [contenteditable]'

/** A menu drawn over the content, anchored to the control `trigger` renders; opening or closing it moves nothing else on the page. */
export function Menu({ label, items, trigger }: MenuProps) {
  const [open, setOpen] = useState(false)
  const menuId = useUniqueId()
  const anchorRef = useRef<HTMLDivElement>(null)
  /** The control that opened the Menu: where focus goes back to. */
  const openerRef = useRef<HTMLElement | null>(null)

  /** Closes the Menu and, unless told otherwise, hands focus back to the control that opened it. */
  const close = (restoreFocus = true) => {
    setOpen(false)
    if (restoreFocus) openerRef.current?.focus()
  }

  const menuRef = useRef<HTMLDivElement>(null)
  const itemRefs = useRef<(HTMLElement | null)[]>([])
  const itemElements = () => itemRefs.current.filter((element): element is HTMLElement => element !== null)
  /** Focuses the item at `index`, counted from the end when negative and wrapping past either end. */
  const focusItem = (index: number) => {
    const elements = itemElements()
    elements[(index + elements.length) % elements.length]?.focus()
  }

  /** Bumped when the page scrolls or resizes under an open menu, so it is placed again against the trigger's new position. */
  const [placementPass, setPlacementPass] = useState(0)

  // The only writer of the menu's top, left and max block size, so a pass that places it as before leaves the same values on the element.
  // Drawn fixed to the viewport so no scrolling or clipping ancestor cuts it off, and placed against the trigger's box. Measured before
  // paint, from the default placement below the trigger and at its start edge. It opens above the trigger when that leaves the whole menu
  // on screen; when neither side has room it opens on the side with more, scrolling within that room. It aligns to the trigger's end edge
  // when the start placement runs off the inline end and the end placement stays on screen.
  useLayoutEffect(() => {
    const menu = menuRef.current
    const anchor = anchorRef.current
    if (!open || !menu || !anchor) return
    const anchorBox = anchor.getBoundingClientRect()
    const rtl = getComputedStyle(anchor).direction === 'rtl'
    menu.style.maxBlockSize = ''
    const width = menu.getBoundingClientRect().width
    const startLeft = rtl ? anchorBox.right - width : anchorBox.left
    const endLeft = rtl ? anchorBox.left : anchorBox.right - width
    menu.style.top = `${anchorBox.bottom}px`
    menu.style.left = `${startLeft}px`
    const menuBox = menu.getBoundingClientRect()
    const viewportWidth = document.documentElement.clientWidth
    const overflowsEnd = rtl ? menuBox.left < 0 : menuBox.right > viewportWidth
    const endFits = rtl ? anchorBox.left + menuBox.width <= viewportWidth : anchorBox.right - menuBox.width >= 0
    const roomBelow = window.innerHeight - anchorBox.bottom
    const roomAbove = anchorBox.top
    const overflowsBelow = menuBox.bottom > window.innerHeight
    const above = overflowsBelow && (roomAbove >= menuBox.height || roomAbove > roomBelow)
    const room = above ? roomAbove : roomBelow
    const maxHeight = overflowsBelow && menuBox.height > room ? room : undefined
    const end = overflowsEnd && endFits
    menu.style.top = `${above ? anchorBox.top - (maxHeight ?? menuBox.height) : anchorBox.bottom}px`
    menu.style.left = `${end ? endLeft : startLeft}px`
    menu.style.maxBlockSize = maxHeight === undefined ? '' : `${maxHeight}px`
  }, [open, placementPass])

  // The menu stays with its trigger while the page, or an ancestor of the trigger, scrolls or the window resizes.
  useEffect(() => {
    if (!open) return
    const placeAgain = (event: Event) => {
      if (event.target instanceof Node && menuRef.current?.contains(event.target)) return
      setPlacementPass((count) => count + 1)
    }
    document.addEventListener('scroll', placeAgain, true)
    window.addEventListener('resize', placeAgain)
    return () => {
      document.removeEventListener('scroll', placeAgain, true)
      window.removeEventListener('resize', placeAgain)
    }
  }, [open])

  // Opening moves focus into the menu: onto the selected item, else the first.
  useEffect(() => {
    if (open) focusItem(Math.max(0, items.findIndex((item) => item.selected)))
  }, [open])

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      if (anchorRef.current?.contains(event.target as Node)) return
      // The press's own mousedown moves focus next: onto what was pressed if it takes focus, else off to the page. Only in the second
      // case is focus given back to the trigger, once that has happened.
      const pressedTakesFocus = (event.target as Element).closest?.(focusable) != null
      close(false)
      if (!pressedTakesFocus) setTimeout(() => openerRef.current?.focus())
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
        onClick: (event) => {
          openerRef.current = event.currentTarget as HTMLElement
          setOpen(!open)
        },
        'aria-haspopup': 'menu',
        'aria-expanded': open,
        'aria-controls': menuId,
      })}
      {open && (
        <div class="ui-menu" ref={menuRef} role="menu" id={menuId} aria-label={label}>
          {items.map((item, index) => (
            <button
              type="button"
              role={item.selected === undefined ? 'menuitem' : 'menuitemradio'}
              aria-checked={item.selected}
              class="ui-menu__item ui-state-layer"
              key={index}
              ref={(element) => {
                itemRefs.current[index] = element
              }}
              onClick={() => {
                close()
                item.onSelect()
              }}
            >
              {item.selected && <Icon symbol={CheckIcon} size="var(--ui-menu-check-size)" />}
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

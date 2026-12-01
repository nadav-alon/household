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

/** `top` and `left` are the open menu's viewport coordinates; absent until it has been measured. */
const defaultPlacement: { above: boolean; end: boolean; maxHeight: number | undefined; top?: number; left?: number } = { above: false, end: false, maxHeight: undefined }

/** A menu drawn over the content, anchored to the control `trigger` renders; opening or closing it moves nothing else on the page. */
export function Menu({ label, items, trigger }: MenuProps) {
  const [open, setOpen] = useState(false)
  const [placement, setPlacement] = useState(defaultPlacement)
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
  const [replacements, setReplacements] = useState(0)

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
    setPlacement({
      above,
      end,
      maxHeight,
      top: above ? anchorBox.top - (maxHeight ?? menuBox.height) : anchorBox.bottom,
      left: end ? endLeft : startLeft,
    })
  }, [open, replacements])

  // The menu stays with its trigger while the page, or an ancestor of the trigger, scrolls or the window resizes.
  useEffect(() => {
    if (!open) return
    const replace = (event: Event) => {
      if (event.target instanceof Node && menuRef.current?.contains(event.target)) return
      setReplacements((count) => count + 1)
    }
    document.addEventListener('scroll', replace, true)
    window.addEventListener('resize', replace)
    return () => {
      document.removeEventListener('scroll', replace, true)
      window.removeEventListener('resize', replace)
    }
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
        <div class={['ui-menu', placement.above && 'ui-menu--above', placement.end && 'ui-menu--end'].filter(Boolean).join(' ')}
          ref={menuRef} style={placement.top === undefined ? undefined : { top: `${placement.top}px`, left: `${placement.left}px`, maxBlockSize: placement.maxHeight === undefined ? undefined : `${placement.maxHeight}px` }} role="menu" id={menuId} aria-label={label}>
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

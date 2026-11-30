import type { ComponentChildren } from 'preact'
import { useRef, useState } from 'preact/hooks'
import { useUniqueId } from './useUniqueId.ts'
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
  onSelect: () => void
}

export interface MenuProps {
  /** Accessible name of the menu. */
  label: string
  items: MenuItem[]
  /** Renders the control that opens the Menu; spread the given props onto its button. */
  trigger: (props: MenuTriggerProps) => ComponentChildren
}

/** A menu drawn over the content, anchored to the control `trigger` renders; opening or closing it moves nothing else on the page. */
export function Menu({ label, items, trigger }: MenuProps) {
  const [open, setOpen] = useState(false)
  const menuId = useUniqueId()
  const anchorRef = useRef<HTMLDivElement>(null)

  return (
    <div class="ui-menu-anchor" ref={anchorRef}>
      {trigger({
        onClick: () => setOpen(!open),
        'aria-haspopup': 'menu',
        'aria-expanded': open,
        'aria-controls': menuId,
      })}
      {open && (
        <div class="ui-menu" role="menu" id={menuId} aria-label={label}>
          {items.map((item) => (
            <button type="button" role="menuitem" class="ui-menu__item ui-state-layer" key={item.label}>
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

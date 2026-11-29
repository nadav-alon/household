import type { JSX } from 'preact'
import { Icon, type IconSymbol } from '../ui/Icon.tsx'
import './Navigation.css'

export interface NavigationDestination<K extends string = string> {
  /** Identifies the destination in `active` and `onSelect`. */
  key: K
  label: string
  icon: IconSymbol
  href: string
}

export interface NavigationProps<K extends string = string> {
  destinations: NavigationDestination<K>[]
  /** The `key` of the destination being shown. */
  active: K
  onSelect: (key: K) => void
}

/** A plain primary click: the browser's own open-in-new-tab and download gestures are not it. */
const isPlainClick = (event: JSX.TargetedMouseEvent<HTMLAnchorElement>) =>
  event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey

/**
 * The app's navigation: a bottom bar below 600px and a side rail from 600px. Each destination is a real link, so the
 * router stays the app's: a plain click calls `onSelect` and cancels the navigation, any other click is left to the browser.
 * While it is mounted the kit's `--shell-bar-height` and `--shell-rail-width` are non-zero, so `Fab` and `Snackbar` clear it.
 */
export function Navigation<K extends string>({ destinations, active, onSelect }: NavigationProps<K>) {
  return (
    <nav class="shell-navigation" aria-label="Main">
      {destinations.map(({ key, label, icon, href }) => (
        <a
          key={key}
          href={href}
          class="shell-navigation__item"
          aria-current={key === active ? 'page' : undefined}
          onClick={(event) => {
            if (!isPlainClick(event)) return
            event.preventDefault()
            onSelect(key)
          }}
        >
          <span class="shell-navigation__indicator">
            <Icon symbol={icon} size="1.5rem" />
          </span>
          <span class="shell-navigation__label">{label}</span>
        </a>
      ))}
    </nav>
  )
}

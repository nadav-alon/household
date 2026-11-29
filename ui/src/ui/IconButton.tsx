import type { JSX } from 'preact'
import { Icon, type IconSymbol } from './Icon.tsx'
import './stateLayer.css'
import './IconButton.css'

export interface IconButtonProps
  extends Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, 'class' | 'className' | 'children' | 'aria-label'> {
  symbol: IconSymbol
  /** The button's accessible name; the icon itself stays decorative. */
  label: string
}

/** A native `<button>` showing only an icon. Its `title` tooltip defaults to `label`; a caller's own `title` wins. */
export function IconButton({ symbol, label, title = label, type = 'button', ...rest }: IconButtonProps) {
  return (
    <button {...rest} type={type} aria-label={label} title={title} class="ui-icon-button ui-state-layer">
      <Icon symbol={symbol} size="1.5rem" />
    </button>
  )
}

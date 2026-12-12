import type { JSX } from 'preact'
import { Icon, type IconSymbol } from './Icon.tsx'
import './stateLayer.css'
import './Fab.css'

export interface FabProps
  extends Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, 'class' | 'className' | 'children' | 'aria-label'> {
  symbol: IconSymbol
  /** The button's accessible name; the icon itself stays decorative. */
  label: string
  /** Shows `label` beside the icon, as an M3 extended FAB; the default is icon-only. */
  extended?: boolean
}

/** The screen's primary action, as a native `<button>` showing an icon, and with `extended` its label too. */
export function Fab({ symbol, label, extended = false, type = 'button', ...rest }: FabProps) {
  return (
    <button
      {...rest}
      type={type}
      aria-label={extended ? undefined : label}
      class={['ui-fab', extended && 'ui-fab--extended', 'ui-state-layer'].filter(Boolean).join(' ')}
    >
      <Icon symbol={symbol} size="1.5rem" />
      {extended && <span class="ui-fab__label">{label}</span>}
    </button>
  )
}

import ErrorIcon from '~icons/material-symbols/error'
import InfoIcon from '~icons/material-symbols/info'
import CloseIcon from '~icons/material-symbols/close'
import { Button, buttonClass } from './Button.tsx'
import type { ButtonAction } from './ButtonAction.ts'
import { Icon } from './Icon.tsx'
import { IconButton } from './IconButton.tsx'
import './AlertBanner.css'

/** A navigation action: a native link, so modified clicks and the status-bar URL behave as for any `<a>`. */
export interface LinkAction {
  label: string
  href: string
  /** A link has no handler; give `href` or `onAction`, never both. */
  onAction?: never
}

export interface AlertBannerProps {
  /** What the household needs to know, for example `2 urgent Items`. */
  message: string
  /** `urgent` (the default) is error-coloured with an error icon; `advisory` is the calmer secondary look with an info icon. Both are announced as an alert. */
  tone?: 'urgent' | 'advisory'
  /** An optional button, or link when it has an `href`, beside the message, for example Review. */
  action?: (ButtonAction & { href?: never }) | LinkAction
  /** When given, the banner shows a dismiss button that calls it; hiding the banner is the caller's to do. */
  onDismiss?: () => void
  /** Set when the banner spans the window edge to edge (above the app bar): it then has square corners. Inset in a column, leave it unset and the corners stay rounded. */
  edge?: boolean
}

/** A banner announced to assistive tech as an alert. */
export function AlertBanner({ message, tone = 'urgent', action, onDismiss, edge = false }: AlertBannerProps) {
  return (
    <div role="alert" class={`ui-alert-banner ui-alert-banner--${tone}${edge ? ' ui-alert-banner--edge' : ''}`}>
      <Icon symbol={tone === 'urgent' ? ErrorIcon : InfoIcon} size="1.5rem" />
      <p class="ui-alert-banner__text">{message}</p>
      {action &&
        ('href' in action ? (
          <a class={buttonClass('text')} href={action.href}>
            {action.label}
          </a>
        ) : (
          <Button variant="text" onClick={action.onAction}>
            {action.label}
          </Button>
        ))}
      {onDismiss && <IconButton symbol={CloseIcon} label="Dismiss" onClick={onDismiss} />}
    </div>
  )
}

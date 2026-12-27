import type { ComponentChildren } from 'preact'
import { Icon, type IconSymbol } from './Icon.tsx'
import { useUniqueId } from './useUniqueId.ts'
import './stateLayer.css'
import './ListRow.css'

interface ListRowBaseProps {
  headline: string
  /** Content pinned to the row's start, such as a selection Checkbox. It sits outside the row's link, label or text button, so operating it never activates the row. */
  leading?: ComponentChildren
  supporting?: string
  /** Content pinned to the row's end, such as a status. */
  trailing?: ComponentChildren
  /** Below 600px, drops the trailing slot under the text so a wide control never squeezes the headline. */
  stackTrailing?: boolean
  /** De-emphasises the row visually. */
  muted?: boolean
  /** Sets the headline in the error colour, for a row whose action is destructive. */
  destructive?: boolean
}

type SupportingIconProps =
  | {
      /** A decorative icon before the supporting text; it and the text then take the tertiary colour, as for a state such as "Running low". Ignored without `supporting`. */
      supportingIcon: IconSymbol
      /** `'urgent'` sets the icon and supporting text in the error colour instead of the tertiary one. */
      supportingTone?: 'urgent'
    }
  | {
      supportingIcon?: IconSymbol
      supportingTone?: never
    }

export type ListRowProps = ListRowBaseProps &
  SupportingIconProps &
  (
    | {
        /** Makes the whole row a native link to this href; `trailing` is then decoration inside the link, and `onFollow` handles the click. */
        href: string
        onFollow: () => void
        control?: never
        onActivate?: never
        'aria-expanded'?: never
        'aria-controls'?: never
      }
    | {
        href?: never
        onFollow?: never
        /** A form control pinned to the row's end; the whole row is its label, so tapping anywhere on it operates the control. Not combinable with `onActivate`. */
        control: ComponentChildren
        onActivate?: never
        'aria-expanded'?: never
        'aria-controls'?: never
      }
    | {
        href?: never
        onFollow?: never
        control?: never
        /** Makes the text a native button that calls this; the trailing slot stays a separate control. */
        onActivate?: () => void
        /** Whether the controlled region is open; set on the button, so the row announces its state beyond its name. */
        'aria-expanded'?: boolean
        /** The id of the region the button shows or hides. */
        'aria-controls'?: string
      }
  )

/** A native `<li>`; render inside a `<ul>` or `<ol>`. */
export function ListRow({ headline, leading, supporting, supportingIcon, supportingTone, trailing, control, muted = false, destructive = false, stackTrailing = false, onActivate, href, onFollow, 'aria-expanded': ariaExpanded, 'aria-controls': ariaControls }: ListRowProps) {
  const id = useUniqueId()
  const headlineId = `${id}-headline`
  const supportingId = `${id}-supporting`
  const text = (
    <>
      <span class="ui-list-row__headline" id={headlineId}>
        {headline}
      </span>
      {supporting ? (
        <span class={`ui-list-row__supporting${supportingIcon ? ' ui-list-row__supporting--with-icon' : ''}${supportingTone === 'urgent' ? ' ui-list-row__supporting--urgent' : ''}`} id={supportingId}>
          {supportingIcon ? <Icon symbol={supportingIcon} size="1.125rem" /> : null}
          {supporting}
        </span>
      ) : null}
    </>
  )
  const content = (
    <>
      {onActivate ? (
        <button
          type="button"
          class="ui-list-row__text ui-list-row__activate"
          // The spans are inline, so their text would otherwise run together in the button's name.
          aria-labelledby={supporting ? `${headlineId} ${supportingId}` : undefined}
          aria-expanded={ariaExpanded}
          aria-controls={ariaControls}
          onClick={onActivate}
        >
          {text}
        </button>
      ) : (
        <div class="ui-list-row__text">{text}</div>
      )}
      {trailing ? <div class="ui-list-row__trailing">{trailing}</div> : null}
      {control ? <div class="ui-list-row__trailing ui-list-row__control">{control}</div> : null}
    </>
  )
  const activatable = onActivate !== undefined || href !== undefined
  const classes = [
    'ui-list-row',
    muted && 'ui-list-row--muted',
    destructive && 'ui-list-row--destructive',
    (control || href !== undefined) && 'ui-list-row--labelled',
    stackTrailing && 'ui-list-row--stack-trailing',
    (activatable || control) && 'ui-list-row--bleed',
    onActivate && 'ui-list-row--activatable ui-state-layer',
    supporting && 'ui-list-row--two-line',
    leading && 'ui-list-row--leading',
  ]
  return (
    <li class={classes.filter(Boolean).join(' ')}>
      {leading ? <div class="ui-list-row__leading">{leading}</div> : null}
      {href !== undefined ? (
        <a
          class="ui-list-row__link ui-state-layer"
          href={href}
          onClick={(event) => {
            // Leave modified and non-primary clicks to the browser, so a row can open in a new tab or window.
            if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
            event.preventDefault()
            onFollow()
          }}
        >
          {content}
        </a>
      ) : control ? (
        <label class="ui-list-row__label ui-state-layer">{content}</label>
      ) : (
        content
      )}
    </li>
  )
}

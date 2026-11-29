import type { JSX } from 'preact'
import './Switch.css'

export interface SwitchProps extends Omit<JSX.InputHTMLAttributes<HTMLInputElement>, 'type' | 'role' | 'class' | 'className'> {
  /** A tappable label beside the switch. Without it, name the switch with `aria-label`, or let a surrounding label name it. */
  label?: string
}

/** A native `<input type="checkbox" role="switch">`; the track, handle and state layer are drawn around it, and `onChange`, `checked`, `disabled` and the other input props pass through. */
export function Switch({ label, ...rest }: SwitchProps) {
  const control = (
    <span class="ui-switch__control">
      <input {...rest} type="checkbox" role="switch" class="ui-switch__input" />
      <span class="ui-switch__track" aria-hidden="true">
        <span class="ui-switch__handle" />
      </span>
    </span>
  )
  if (label === undefined) return <span class="ui-switch">{control}</span>
  return (
    <label class="ui-switch ui-switch--labelled">
      {control}
      <span class="ui-switch__label">{label}</span>
    </label>
  )
}

import CheckIcon from '~icons/material-symbols/check'
import { Icon } from './Icon.tsx'
import './stateLayer.css'
import './SegmentedButton.css'

export interface SegmentedOption<Value extends string> {
  value: Value
  label: string
}

export interface SegmentedButtonProps<Value extends string> {
  /** The group's accessible name. */
  label: string
  options: readonly SegmentedOption<Value>[]
  value: Value
  onChange: (value: Value) => void
  /** Below 600px, spans the container's inline size with equal-width segments; from 600px up it hugs its labels as without it. */
  fill?: boolean
}

/** A group of native toggle buttons, one per option; the selected one has `aria-pressed="true"` and a leading check. */
export function SegmentedButton<Value extends string>({ label, options, value, onChange, fill = false }: SegmentedButtonProps<Value>) {
  return (
    <div role="group" aria-label={label} class={fill ? 'ui-segmented ui-segmented--fill' : 'ui-segmented'}>
      {options.map((option) => {
        const selected = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            class="ui-segmented__option ui-state-layer"
            aria-pressed={selected}
            onClick={() => onChange(option.value)}
          >
            {selected && <Icon symbol={CheckIcon} size="1.125rem" />}
            <span class="ui-segmented__label">{option.label}</span>
          </button>
        )
      })}
    </div>
  )
}

import CheckIcon from '~icons/material-symbols/check'
import { Icon, type IconSymbol } from './Icon.tsx'
import './stateLayer.css'
import './SegmentedButton.css'

export interface SegmentedOption<Value extends string> {
  value: Value
  label: string
}

export interface IconSegmentedOption<Value extends string> extends SegmentedOption<Value> {
  /** Shown in place of the label, which stays the button's accessible name. */
  icon: IconSymbol
}

interface SegmentedButtonBaseProps<Value extends string> {
  /** The group's accessible name. */
  label: string
  value: Value
  onChange: (value: Value) => void
  /** Below 600px, spans the container's inline size with equal-width segments; from 600px up it hugs its labels as without it. */
  fill?: boolean
}

export type SegmentedButtonProps<Value extends string> =
  | (SegmentedButtonBaseProps<Value> & { iconOnly?: false; options: readonly SegmentedOption<Value>[] })
  | (SegmentedButtonBaseProps<Value> & {
      /** Shows each option's icon alone, 44dp wide, so the group fits a one-line row. */
      iconOnly: true
      options: readonly IconSegmentedOption<Value>[]
    })

/** A group of native toggle buttons, one per option; the selected one has `aria-pressed="true"` and a leading check, or in the icon-only form a filled container. */
export function SegmentedButton<Value extends string>(props: SegmentedButtonProps<Value>) {
  const { label, value, onChange, fill = false } = props
  const classes = ['ui-segmented', fill && 'ui-segmented--fill', props.iconOnly && 'ui-segmented--icon-only']
  return (
    <div role="group" aria-label={label} class={classes.filter(Boolean).join(' ')}>
      {props.options.map((option) => {
        const selected = option.value === value
        if (props.iconOnly) {
          const { icon } = option as IconSegmentedOption<Value>
          return (
            <button
              key={option.value}
              type="button"
              class="ui-segmented__option ui-state-layer"
              aria-label={option.label}
              title={option.label}
              aria-pressed={selected}
              onClick={() => onChange(option.value)}
            >
              <Icon symbol={icon} size="1.5rem" />
            </button>
          )
        }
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

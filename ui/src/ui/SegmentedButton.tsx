import type { ComponentChildren } from 'preact'
import CheckIcon from '~icons/material-symbols/check'
import { Icon, type IconSymbol } from './Icon.tsx'
import './stateLayer.css'
import './SegmentedButton.css'

export interface SegmentedOption<Value extends string> {
  value: Value
  label: string
}

export interface IconSegmentedOption<Value extends string> extends SegmentedOption<Value> {
  /** Shown in place of the label, or above it with `labelled`. The label is the button's accessible name either way. */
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
      /** The icon form: each option shows its icon, and the selected one has a filled container instead of a check. Without `labelled` the icon stands alone in a segment 48dp wide, so the group fits a one-line row. */
      iconOnly: true
      /** Also shows each option's label under its icon, making the segment 48dp tall and as wide as its label needs. */
      labelled?: boolean
      options: readonly IconSegmentedOption<Value>[]
    })

/** A group of native toggle buttons, one per option; the selected one has `aria-pressed="true"` and a leading check, or in the icon-only form a filled container. */
export function SegmentedButton<Value extends string>(props: SegmentedButtonProps<Value>) {
  const { label, value, onChange, fill = false } = props
  const classes = ['ui-segmented', fill && 'ui-segmented--fill', props.iconOnly && 'ui-segmented--icon-only', props.iconOnly && props.labelled && 'ui-segmented--labelled']
  const segments: { option: SegmentedOption<Value>; accessibleName?: string; content: ComponentChildren }[] = props.iconOnly
    ? props.options.map((option) => ({
        option,
        accessibleName: option.label,
        content: (
          <>
            <Icon symbol={option.icon} size="1.5rem" />
            {props.labelled && <span class="ui-segmented__label">{option.label}</span>}
          </>
        ),
      }))
    : props.options.map((option) => ({
        option,
        content: (
          <>
            {option.value === value && <Icon symbol={CheckIcon} size="1.125rem" />}
            <span class="ui-segmented__label">{option.label}</span>
          </>
        ),
      }))
  return (
    <div role="group" aria-label={label} class={classes.filter(Boolean).join(' ')}>
      {segments.map(({ option, accessibleName, content }) => (
        <button
          key={option.value}
          type="button"
          class="ui-segmented__option ui-state-layer"
          aria-label={accessibleName}
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
        >
          {content}
        </button>
      ))}
    </div>
  )
}

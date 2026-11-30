import './ProgressIndicator.css'

interface ProgressIndicatorBase {
  /** What is loading or measured, for example `Loading recipes`. It is the indicator's accessible name. */
  label: string
}

/** A progress indicator with no known end: `linear` is a bar across its container; `circular` is a 48dp spinner. */
export interface IndeterminateProgressIndicatorProps extends ProgressIndicatorBase {
  variant: 'linear' | 'circular'
  value?: undefined
}

/** A linear bar filled to `value` of `max`; a value above `max` fills it fully. */
export interface DeterminateProgressIndicatorProps extends ProgressIndicatorBase {
  variant: 'linear'
  value: number
  max: number
  /** Draws the active indicator in the error colour, for a value past its target. */
  exceeded?: boolean
}

export type ProgressIndicatorProps = IndeterminateProgressIndicatorProps | DeterminateProgressIndicatorProps

/** An M3 progress indicator: indeterminate says work is under way; determinate (linear only) also says how far along. */
export function ProgressIndicator(props: ProgressIndicatorProps) {
  const { variant, label } = props
  if (props.value !== undefined) {
    const { value, max } = props
    const fraction = max > 0 ? Math.min(Math.max(value / max, 0), 1) : 0
    return (
      <div
        class={[
          'ui-progress',
          'ui-progress--linear',
          'ui-progress--determinate',
          fraction <= 0 && 'ui-progress--empty',
          props.exceeded && 'ui-progress--exceeded',
        ]
          .filter(Boolean)
          .join(' ')}
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuenow={value}
        aria-valuemax={max}
      >
        <span class="ui-progress__active" style={{ width: `${fraction * 100}%` }} />
        {fraction < 1 && <span class="ui-progress__remaining" />}
      </div>
    )
  }
  return (
    <div class={`ui-progress ui-progress--${variant}`} role="progressbar" aria-label={label}>
      {variant === 'linear' ? (
        <span class="ui-progress__bar" />
      ) : (
        <svg class="ui-progress__svg" viewBox="0 0 48 48" aria-hidden="true">
          <circle class="ui-progress__track" cx="24" cy="24" r="22" />
          <circle class="ui-progress__arc" cx="24" cy="24" r="22" />
        </svg>
      )}
    </div>
  )
}

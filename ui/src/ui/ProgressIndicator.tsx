import './ProgressIndicator.css'

export interface ProgressIndicatorProps {
  /** `linear` is a bar across its container; `circular` is a 48dp spinner. */
  variant: 'linear' | 'circular'
  /** What is loading, for example `Loading recipes`. It is the indicator's accessible name. */
  label: string
}

/** An indeterminate M3 progress indicator: it says work is under way, never how far along it is. */
export function ProgressIndicator({ variant, label }: ProgressIndicatorProps) {
  if (variant === 'linear') {
    return (
      <div class="ui-progress ui-progress--linear" role="progressbar" aria-label={label}>
        <span class="ui-progress__bar" />
      </div>
    )
  }
  return (
    <div class="ui-progress ui-progress--circular" role="progressbar" aria-label={label}>
      <svg class="ui-progress__svg" viewBox="0 0 48 48" aria-hidden="true">
        <circle class="ui-progress__track" cx="24" cy="24" r="22" />
        <circle class="ui-progress__arc" cx="24" cy="24" r="22" />
      </svg>
    </div>
  )
}

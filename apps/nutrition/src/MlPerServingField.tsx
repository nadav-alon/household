import { TextField } from 'household-ui/ui/TextField.tsx'

export interface MlPerServingFieldProps {
  value: string
  error?: string
  /** Called with the typed text, and whether the number input holds text it could not parse, which it reports as empty. */
  onInput: (value: string, badInput: boolean) => void
}

/** The optional volume per Serving of a Food or a Quick Entry, with what filling it in does. */
export function MlPerServingField({ value, error, onInput }: MlPerServingFieldProps) {
  return (
    <>
      <TextField
        label="ml per serving (optional)"
        aria-describedby="ml-hint"
        type="number"
        inputMode="decimal"
        step="any"
        value={value}
        error={error}
        onInput={(event) => {
          const { value: typed, validity } = event.currentTarget
          onInput(typed, typed === '' && validity.badInput)
        }}
      />
      <p id="ml-hint" class="field-hint">Counts toward Hydration when logged.</p>
    </>
  )
}

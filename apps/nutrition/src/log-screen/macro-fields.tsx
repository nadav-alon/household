import { nutrition } from 'data-platform'
import { TextField } from 'household-ui/ui/TextField.tsx'
import { MACRO_ERROR } from '../food-field-errors.ts'
import { CALORIES, MACROS, type MacroKey } from '../macros.ts'

/** The text of each macro field. */
export type MacroText = Record<MacroKey, string>

/**
 * The message for a macro's text, or undefined when it is a number of zero or more; a blank one is fine
 * unless it is required. `badInput` marks a value that could not be read, leaving the text empty.
 */
function macroError(text: string, required: boolean, badInput: boolean): string | undefined {
  if (badInput) return MACRO_ERROR
  if (text.trim() === '') return required ? MACRO_ERROR : undefined
  const value = Number(text)
  if (!Number.isFinite(value) || value < 0) return MACRO_ERROR
  return undefined
}

/** The message for each macro field. Only Calories is required; a blank macro is saved as 0. */
export function macroErrors(text: MacroText, badInput: Partial<Record<MacroKey, boolean>>): Record<MacroKey, string | undefined> {
  return Object.fromEntries(MACROS.map(({ key }) => [key, macroError(text[key], key === CALORIES.key, badInput[key] === true)])) as Record<MacroKey, string | undefined>
}

/** The per-Serving Nutrition the macro texts hold; only call it once every text is valid. */
export function toNutrition(text: MacroText): nutrition.Nutrition {
  return {
    kcal: nutrition.kcal(Number(text.kcal)),
    proteinG: nutrition.grams(Number(text.proteinG)),
    carbsG: nutrition.grams(Number(text.carbsG)),
    fatG: nutrition.grams(Number(text.fatG)),
  }
}

/** A decimal field; `onValue` is told when its text could not be parsed, which the input reports as empty. */
export function numberField(key: string, label: string, value: string, error: string | undefined, onValue: (value: string, unparsed: boolean) => void) {
  return (
    <TextField
      key={key}
      label={label}
      type="number"
      inputMode="decimal"
      step="any"
      value={value}
      onInput={(event) => {
        const { value, validity } = event.currentTarget
        onValue(value, value === '' && validity.badInput)
      }}
      error={error}
    />
  )
}

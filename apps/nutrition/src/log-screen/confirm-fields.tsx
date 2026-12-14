import { useState } from 'preact/hooks'
import type { ComponentChildren } from 'preact'
import { nutrition } from 'data-platform'
import { TextField } from 'household-ui/ui/TextField.tsx'
import { defaultEatenTime, type Day } from '../day.ts'
import { fromLocalInput, toLocalInput } from '../log/local-datetime.ts'
import { MealTypeField } from '../log/MealTypeField.tsx'
import { isServings, servings as toServings, type Servings } from '../log/servings.ts'
import { guessMealType } from '../meal-type.ts'

/** What the confirm fields settle on once valid: how much, which Meal Type, and when. */
export interface ConfirmValues {
  servings: Servings
  mealType: nutrition.MealType
  eatenAt: Date
}

/** The values the confirm form starts with, untouched: 1 Serving at the Day's default eaten time (to the minute, as the form shows it) with the guessed Meal Type. */
export function defaultConfirmValues(day: Day, now: Date): ConfirmValues {
  const eatenAt = fromLocalInput(toLocalInput(defaultEatenTime(day, now)))!
  return { servings: toServings(1), mealType: guessMealType(eatenAt), eatenAt }
}

/** Where the confirm fields start: the servings text, the eaten-time text, and a Meal Type that, when set, counts as already picked. */
export interface ConfirmInitial {
  servingsText: string
  eatenText: string
  mealType: nutrition.MealType | null
}

/** The start for a new entry: the given servings text (default 1) at the Day's default eaten time, with the Meal Type left to follow it. */
export function newEntryInitial(day: Day, now: Date, servingsText = '1'): ConfirmInitial {
  return { servingsText, eatenText: toLocalInput(defaultEatenTime(day, now)), mealType: null }
}

/**
 * The fields for logging a Food, a Recent or a Quick Entry, and for editing a Log Entry: servings
 * (fractions allowed), Meal Type, and eaten time. `initial` says where they start (see
 * `newEntryInitial` for a new entry); a Meal Type in it counts as already picked, otherwise the Meal
 * Type follows the eaten time until the Member picks one themselves. Given `gramsPerServing`, a
 * Grams field is added and the grams and servings stay in sync: whichever was typed last sets the
 * other, Servings being grams ÷ `gramsPerServing`, and the grams text is kept as typed while it is
 * being edited. `values` is undefined while any field is invalid, `servings` is the parsed Servings
 * alone (undefined while that field is invalid), and `fields` shows the message for each. `dirty` is
 * whether any field differs from where it started, judged on the raw text so an invalid field
 * still counts.
 */
export function useConfirmFields(
  initial: ConfirmInitial,
  gramsPerServing?: nutrition.PositiveGrams,
): { values: ConfirmValues | undefined; servings: Servings | undefined; dirty: boolean; fields: ComponentChildren } {
  const [start] = useState(initial)
  const [typedServingsText, setServingsText] = useState(start.servingsText)
  // The Grams text as typed, while that field is the one last edited; null while Servings is.
  const [typedGrams, setTypedGrams] = useState<string | null>(null)
  const [eatenText, setEatenText] = useState<string>(start.eatenText)
  const [pickedMealType, setPickedMealType] = useState<nutrition.MealType | null>(start.mealType)

  const typedGramsValue = Number(typedGrams)
  const gramsValid = typedGrams !== null && typedGrams.trim() !== '' && typedGramsValue > 0 && Number.isFinite(typedGramsValue)
  const servingsText =
    typedGrams === null || gramsPerServing === undefined ? typedServingsText : gramsValid ? String(typedGramsValue / gramsPerServing) : ''
  const parsedServings = Number(servingsText)
  const servingsValid = servingsText.trim() !== '' && isServings(parsedServings)
  const eatenAt = fromLocalInput(eatenText)
  const mealType = pickedMealType ?? (eatenAt ? guessMealType(eatenAt) : 'snack')

  const gramsText =
    typedGrams ?? (servingsValid && gramsPerServing !== undefined ? String(Number((parsedServings * gramsPerServing).toPrecision(12))) : '')

  const values =
    servingsValid && eatenAt ? { servings: toServings(parsedServings), mealType, eatenAt } : undefined
  const fields = (
    <>
      <TextField
        label="Servings"
        type="number"
        inputMode="decimal"
        step="any"
        value={servingsText}
        onInput={(event) => {
          setTypedGrams(null)
          setServingsText(event.currentTarget.value)
        }}
        error={servingsValid || typedGrams !== null ? undefined : 'Servings must be a positive number.'}
      />
      {gramsPerServing !== undefined && (
        <TextField
          label="Grams"
          type="number"
          inputMode="decimal"
          step="any"
          value={gramsText}
          onInput={(event) => setTypedGrams(event.currentTarget.value)}
          error={typedGrams === null || gramsValid ? undefined : 'Grams must be a positive number.'}
        />
      )}
      <MealTypeField value={mealType} onChange={setPickedMealType} />
      <TextField
        label="Eaten at"
        type="datetime-local"
        value={eatenText}
        onInput={(event) => setEatenText(event.currentTarget.value)}
        error={eatenAt ? undefined : 'Enter the time you ate it.'}
      />
    </>
  )
  const dirty =
    servingsText !== start.servingsText || eatenText !== start.eatenText || pickedMealType !== start.mealType
  return { values, servings: servingsValid ? toServings(parsedServings) : undefined, dirty, fields }
}

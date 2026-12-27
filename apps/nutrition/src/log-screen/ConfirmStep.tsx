import { useState } from 'preact/hooks'
import type { JSX } from 'preact'
import { Button } from 'household-ui/ui/Button.tsx'
import { BackArrow } from '../BackArrow.tsx'
import { NutritionGrid } from '../NutritionGrid.tsx'
import { errorMessage } from '../error-message.ts'
import type { SavedFood } from '../foods/foods.ts'
import { rescaleNutrition } from '../log/rescale.ts'
import { servings as toServings } from '../log/servings.ts'
import { newEntryInitial, useConfirmFields } from './confirm-fields.tsx'
import { logWithDrink, type LogStepProps, type Picked } from './log-picked.ts'
import { useDrink } from './use-drink.tsx'
import { useFocusFirstInvalid } from '../use-focus-first-invalid.ts'

export type { Picked }

export type ConfirmStepProps = LogStepProps & {
  picked: Picked
  /** The Household's Foods, whose Drinks can be picked to log beside this one. */
  foods: readonly SavedFood[]
}


/** Confirms a picked Food or Recent: servings, Meal Type and eaten time, then logs it, with a drink beside it if one is added to a Food. */
export function ConfirmStep({ log, stock, picked, foods, day, now, onSaved, onBack }: ConfirmStepProps) {
  const { values, servings, fields } = useConfirmFields(newEntryInitial(day, now), picked.gramsPerServing)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  /** Whether Save has been tapped, after which the drink's messages show. */
  const [saveTapped, setSaveTapped] = useState(false)
  const drink = useDrink(foods, saveTapped)
  const { formRef, onSaveFailed } = useFocusFirstInvalid()

  const eaten = servings && rescaleNutrition(picked.perServing, toServings(1), servings)

  async function handleSubmit(event: JSX.TargetedEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!values || saving) return
    if (!drink.valid) {
      setSaveTapped(true)
      onSaveFailed()
      return
    }
    setSaving(true)
    setError(null)
    try {
      await logWithDrink(log, stock, picked, values, drink.picked)
      onSaved()
    } catch (err) {
      setError(errorMessage(err, 'Could not save.'))
      setSaving(false)
    }
  }

  return (
    <main class="screen log-confirm">
      <BackArrow onClick={onBack} />
      <h2 class="screen-headline">{picked.name}</h2>
      {picked.servingLabel !== undefined && <p>1 serving: {picked.servingLabel}</p>}
      {eaten !== undefined && <NutritionGrid nutrition={eaten} label="Nutrition for these servings" />}
      <form ref={formRef} class="stack" noValidate onSubmit={handleSubmit}>
        {fields}
        {picked.source.kind === 'food' && drink.section}
        {error !== null && <p role="alert">{error}</p>}
        <Button type="submit" variant="filled" disabled={!values || saving}>
          Save
        </Button>
      </form>
    </main>
  )
}

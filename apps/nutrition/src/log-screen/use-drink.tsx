import { useId, useState } from 'preact/hooks'
import type { ComponentChildren } from 'preact'
import { Button } from 'household-ui/ui/Button.tsx'
import { SectionHeading } from 'household-ui/ui/SectionHeading.tsx'
import { TextField } from 'household-ui/ui/TextField.tsx'
import type { EstimateDrink } from '../estimate-link.ts'
import { NAME_ERROR } from '../food-field-errors.ts'
import { MACROS, type MacroKey } from '../macros.ts'
import { parseMlPerServing } from '../ml-per-serving.ts'
import type { Picked } from './log-picked.ts'
import { macroError, numberField, toNutrition } from './macro-fields.tsx'

/** The message for a drink whose ml is empty or not above zero. */
const DRINK_ML_ERROR = 'Enter the drink’s ml, a number above zero.'

/** The drink an estimate link carries, with the link's Estimated flag, which the drink keeps as its own. */
export interface LinkedDrink {
  readonly fields: EstimateDrink
  readonly estimated: boolean
}

/** The drink being added: typed as a name and ml, or carried by an estimate link, which also has macros to edit. */
type Draft = { kind: 'typed'; fields: EstimateDrink } | { kind: 'link'; fields: EstimateDrink; estimated: boolean }

const EMPTY_DRINK: EstimateDrink = { name: '', ml: '', kcal: '0', proteinG: '0', carbsG: '0', fatG: '0' }

export interface DrinkState {
  /** The "Add a drink" button, or the drink's fields once added. */
  section: ComponentChildren
  /** What to log beside the food, as one Serving; undefined when there is no drink or it is not yet valid. */
  picked: Picked | undefined
  /** False only while there is a drink that cannot be logged. */
  valid: boolean
  /** Changes whenever anything the Member can edit about the drink does, for telling unsaved input. */
  snapshot: string
}

/**
 * The one drink that can be added to what is being logged, starting from `linked` when an estimate
 * link carried one. Its messages show only once `showErrors` is set.
 */
export function useDrink(showErrors: boolean, linked?: LinkedDrink): DrinkState {
  const [draft, setDraft] = useState<Draft | null>(linked === undefined ? null : { kind: 'link', ...linked })
  /** The drink's macro fields holding text that could not be read, which the number input reports as empty, or that the estimate link gave unreadably. */
  const [badInput, setBadInput] = useState<Partial<Record<MacroKey, boolean>>>(() =>
    Object.fromEntries((linked?.fields.unreadable ?? []).map((key) => [key, true])),
  )
  const headingId = useId()
  const snapshot = JSON.stringify([draft, MACROS.map(({ key }) => badInput[key] === true)])
  const add = () => {
    setBadInput({})
    setDraft({ kind: 'typed', fields: EMPTY_DRINK })
  }

  if (draft === null) {
    return {
      section: (
        <Button type="button" variant="text" onClick={add}>
          Add a drink
        </Button>
      ),
      picked: undefined,
      valid: true,
      snapshot,
    }
  }

  const { fields } = draft
  const edit = (changes: Partial<EstimateDrink>) => setDraft({ ...draft, fields: { ...fields, ...changes } })
  const ml = parseMlPerServing(fields.ml)
  const drinkMl = 'error' in ml ? undefined : ml.ml
  const errors = {
    name: fields.name.trim() === '' ? NAME_ERROR : undefined,
    ml: drinkMl === undefined ? DRINK_ML_ERROR : undefined,
    kcal: macroError(fields.kcal, true, badInput.kcal === true),
    proteinG: macroError(fields.proteinG, true, badInput.proteinG === true),
    carbsG: macroError(fields.carbsG, true, badInput.carbsG === true),
    fatG: macroError(fields.fatG, true, badInput.fatG === true),
  }
  const valid = Object.values(errors).every((message) => message === undefined)
  const picked: Picked | undefined =
    valid && drinkMl !== undefined
      ? {
          name: fields.name.trim(),
          source: { kind: 'quick' },
          perServing: toNutrition(fields),
          mlPerServing: drinkMl,
          ...(draft.kind === 'link' && draft.estimated && { estimated: true as const }),
        }
      : undefined

  return {
    section: (
      <section class="stack" aria-labelledby={headingId}>
        <hr class="section-divider" />
        <SectionHeading level={2} id={headingId}>
          Drink
        </SectionHeading>
        <TextField label="Drink name" value={fields.name} onInput={(event) => edit({ name: event.currentTarget.value })} error={showErrors ? errors.name : undefined} />
        {numberField('ml', 'Drink ml', fields.ml, showErrors ? errors.ml : undefined, (value) => edit({ ml: value }))}
        {draft.kind === 'link' &&
          MACROS.map(({ key, label, unit }) =>
            numberField(key, `Drink ${label.toLowerCase()} (${unit})`, fields[key], showErrors ? errors[key] : undefined, (value, unparsed) => {
              setBadInput({ ...badInput, [key]: unparsed })
              edit({ [key]: value })
            }),
          )}
        <Button type="button" variant="text" onClick={() => setDraft(null)}>
          Remove drink
        </Button>
      </section>
    ),
    picked,
    valid,
    snapshot,
  }
}

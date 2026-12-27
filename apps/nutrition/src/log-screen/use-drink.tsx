import { useId, useState } from 'preact/hooks'
import type { ComponentChildren } from 'preact'
import type { nutrition } from 'data-platform'
import { Button } from 'household-ui/ui/Button.tsx'
import { ListRow } from 'household-ui/ui/ListRow.tsx'
import { SectionHeading } from 'household-ui/ui/SectionHeading.tsx'
import { TextField } from 'household-ui/ui/TextField.tsx'
import type { DrinkFields, EstimateDrink } from '../estimate-link.ts'
import { NAME_ERROR } from '../food-field-errors.ts'
import { byName } from '../foods/matches.ts'
import { supportingLine } from '../foods/supporting-line.ts'
import type { SavedFood } from '../foods/foods.ts'
import { MACROS, type MacroKey } from '../macros.ts'
import { parseMlPerServing } from '../ml-per-serving.ts'
import { pickedFood, type Picked } from './log-picked.ts'
import { macroError, numberField, toNutrition } from './macro-fields.tsx'

/** The message for a drink whose ml is empty or not above zero. */
const DRINK_ML_ERROR = 'Enter the drink’s ml, a number above zero.'

/** The drink an estimate link carries, with the link's Estimated flag, which the drink keeps as its own. */
export interface LinkedDrink {
  readonly fields: EstimateDrink
  readonly estimated: boolean
}

/** The drink being added: typed as a name and ml, carried by an estimate link, which also has macros to edit, or a saved Food. */
type Draft =
  | { kind: 'typed'; fields: DrinkFields }
  | {
      kind: 'link'
      fields: DrinkFields
      estimated: boolean
      /** The macro fields holding text that could not be read, which the number input reports as empty, or that the estimate link gave unreadably. */
      badInput: Partial<Record<MacroKey, boolean>>
    }
  | { kind: 'food'; food: DrinkFood }

/** A saved Food that is a Drink. */
type DrinkFood = SavedFood & { mlPerServing: nutrition.Milliliters }

function isDrink(food: SavedFood): food is DrinkFood {
  return food.mlPerServing !== undefined
}

const EMPTY_DRINK: DrinkFields = { name: '', ml: '', kcal: '0', proteinG: '0', carbsG: '0', fatG: '0' }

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
 * link carried one. The Drinks among `foods` are offered in place of typing one. Its messages show only once `showErrors` is set.
 */
export function useDrink(foods: readonly SavedFood[], showErrors: boolean, linked?: LinkedDrink): DrinkState {
  const [draft, setDraft] = useState<Draft | null>(() =>
    linked === undefined ? null : { kind: 'link', ...linked, badInput: Object.fromEntries((linked.fields.unreadable ?? []).map((key) => [key, true])) },
  )
  const headingId = useId()
  // A flag cleared back to false must read the same as one never set, or the form would look changed.
  const snapshot = JSON.stringify(
    draft?.kind === 'link' ? { ...draft, badInput: MACROS.map(({ key }) => draft.badInput[key] === true) } : draft,
  )
  const add = () => setDraft({ kind: 'typed', fields: EMPTY_DRINK })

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

  const remove = (
    <Button type="button" variant="text" onClick={() => setDraft(null)}>
      Remove drink
    </Button>
  )
  const frame = (content: ComponentChildren) => (
    <section class="stack" aria-labelledby={headingId}>
      <hr class="section-divider" />
      <SectionHeading level={2} id={headingId}>
        Drink
      </SectionHeading>
      {content}
      {remove}
    </section>
  )

  if (draft.kind === 'food') {
    const { food } = draft
    return {
      section: frame(
        <p>
          {food.name}, {food.mlPerServing} ml
        </p>,
      ),
      picked: pickedFood(food),
      valid: true,
      snapshot,
    }
  }

  const drinks = draft.kind === 'typed' ? foods.filter(isDrink).sort(byName) : []
  const { fields } = draft
  const edit = (changes: Partial<DrinkFields>) => setDraft({ ...draft, fields: { ...fields, ...changes } })
  const ml = parseMlPerServing(fields.ml)
  const drinkMl = 'error' in ml ? undefined : ml.ml
  const unreadable = (key: MacroKey) => draft.kind === 'link' && draft.badInput[key] === true
  // Only Calories is required; a blank macro is saved as 0.
  const errors = {
    name: fields.name.trim() === '' ? NAME_ERROR : undefined,
    ml: drinkMl === undefined ? DRINK_ML_ERROR : undefined,
    kcal: macroError(fields.kcal, true, unreadable('kcal')),
    proteinG: macroError(fields.proteinG, false, unreadable('proteinG')),
    carbsG: macroError(fields.carbsG, false, unreadable('carbsG')),
    fatG: macroError(fields.fatG, false, unreadable('fatG')),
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
    section: frame(
      <>
        {drinks.length > 0 && (
          <ul class="entry-list" aria-label="Saved drinks">
            {drinks.map((food) => (
              <ListRow key={food.id} headline={food.name} supporting={supportingLine(food)} onActivate={() => setDraft({ kind: 'food', food })} />
            ))}
          </ul>
        )}
        <TextField label="Drink name" value={fields.name} onInput={(event) => edit({ name: event.currentTarget.value })} error={showErrors ? errors.name : undefined} />
        {numberField('ml', 'Drink ml', fields.ml, showErrors ? errors.ml : undefined, (value) => edit({ ml: value }))}
        {draft.kind === 'link' &&
          MACROS.map(({ key, label, unit }) =>
            numberField(key, `Drink ${label.toLowerCase()} (${unit})`, fields[key], showErrors ? errors[key] : undefined, (value, unparsed) =>
              setDraft({ ...draft, fields: { ...fields, [key]: value }, badInput: { ...draft.badInput, [key]: unparsed } }),
            ),
          )}
      </>,
    ),
    picked,
    valid,
    snapshot,
  }
}

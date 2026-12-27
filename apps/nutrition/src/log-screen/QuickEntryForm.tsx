import { useEffect, useId, useRef, useState } from 'preact/hooks'
import type { JSX } from 'preact'
import { type core, nutrition } from 'data-platform'
import { Button } from 'household-ui/ui/Button.tsx'
import { Checkbox } from 'household-ui/ui/Checkbox.tsx'
import { SectionHeading } from 'household-ui/ui/SectionHeading.tsx'
import { TextField } from 'household-ui/ui/TextField.tsx'
import type { EstimateDrink, EstimateLink } from '../estimate-link.ts'
import { BackArrow } from '../BackArrow.tsx'
import { useFocusFirstInvalid } from '../use-focus-first-invalid.ts'
import { errorMessage } from '../error-message.ts'
import { findSameFood, type FoodFields, type Foods, type SavedFood } from '../foods/foods.ts'
import { MACRO_ERROR, NAME_ERROR } from '../food-field-errors.ts'
import { CALORIES, MACRO_ROW, MACROS, type Macro, type MacroKey } from '../macros.ts'
import { MlPerServingField } from '../MlPerServingField.tsx'
import { parseMlPerServing } from '../ml-per-serving.ts'
import { servings as toServings } from '../log/servings.ts'
import type { ProductLookup } from '../open-food-facts/open-food-facts.ts'
import { LookupNote, type LookupStatus } from '../open-food-facts/LookupNote.tsx'
import { useLeaveGuard } from '../use-leave-guard.tsx'
import { newEntryInitial, useConfirmFields } from './confirm-fields.tsx'
import { logPicked, showLogged, type LogStepProps, type Picked } from './log-picked.ts'

type MacroText = Record<MacroKey, string>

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

/** The per-Serving Nutrition the macro texts hold; only call it once every text is valid. */
function toNutrition(text: MacroText): nutrition.Nutrition {
  return {
    kcal: nutrition.kcal(Number(text.kcal)),
    proteinG: nutrition.grams(Number(text.proteinG)),
    carbsG: nutrition.grams(Number(text.carbsG)),
    fatG: nutrition.grams(Number(text.fatG)),
  }
}

/** The message for a drink whose ml is empty or not above zero. */
const DRINK_ML_ERROR = 'Enter the drink’s ml, a number above zero.'

/** The drink's per-Serving Nutrition from its macro texts; only call it once every text is valid. */
function drinkNutrition(drink: EstimateDrink): nutrition.Nutrition {
  return toNutrition({ kcal: drink.kcal, proteinG: drink.proteinG, carbsG: drink.carbsG, fatG: drink.fatG })
}

/** The message for a drink's ml text, or undefined when it is a number above zero. */
function drinkMlError(text: string): string | undefined {
  const parsed = parseMlPerServing(text)
  return 'error' in parsed || parsed.ml === undefined ? DRINK_ML_ERROR : undefined
}

/** The Household's Foods as they are now. */
function currentFoods(foods: Foods): Promise<readonly SavedFood[]> {
  return new Promise((resolve, reject) => {
    let stop: (() => void) | undefined
    let settled = false
    const settle = () => {
      settled = true
      stop?.()
    }
    stop = foods.watch(
      (list) => {
        if (settled) return
        settle()
        resolve(list)
      },
      (error) => {
        if (settled) return
        settle()
        reject(error)
      },
    )
    // A listener that fired before `stop` was assigned could not stop itself.
    if (settled) stop()
  })
}

export type QuickEntryFormProps = LogStepProps & {
  foods: Foods
  /** An estimate to start the form from; "Save as food" then starts ticked, and saving logs against a Food of the same name and place rather than adding a duplicate. */
  estimate?: EstimateLink
  /** A name to start the form with when there is no estimate to take it from. */
  initialName?: string
  /** The Catalogue Item the Food being made is linked to; the form then starts with "Save as food" ticked. */
  itemId?: core.ItemId
  /** The Item's barcode; with `lookUpProduct`, the form is prefilled from what the barcode's product is known to be. */
  barcode?: core.Barcode
  lookUpProduct?: ProductLookup
}

/**
 * A name and per-Serving Nutrition typed once, with the confirm fields, logged as a Quick Entry; or,
 * with "Save as food", saved as a Food first and logged as an entry of that Food.
 */
export function QuickEntryForm({ log, stock, foods, day, now, estimate, initialName, itemId, barcode, lookUpProduct, onSaved, onBack }: QuickEntryFormProps) {
  const { values, dirty: confirmDirty, fields } = useConfirmFields(newEntryInitial(day, now, estimate?.servings))
  const [name, setName] = useState(estimate?.name ?? initialName ?? '')
  const [macroText, setMacroText] = useState<MacroText>({
    kcal: estimate?.kcal ?? '',
    proteinG: estimate?.proteinG ?? '',
    carbsG: estimate?.carbsG ?? '',
    fatG: estimate?.fatG ?? '',
  })
  /** The macro fields holding text the number input could not parse, which it reports as empty, or that the estimate link gave unreadably. */
  const [macroBadInput, setMacroBadInput] = useState<Partial<Record<MacroKey, boolean>>>(() =>
    Object.fromEntries((estimate?.unreadable ?? []).map((key) => [key, true])),
  )
  const macroBadInputRef = useRef(macroBadInput)
  macroBadInputRef.current = macroBadInput
  const [saveAsFood, setSaveAsFood] = useState(estimate !== undefined || itemId !== undefined)
  const [place, setPlace] = useState(estimate?.place ?? '')
  const [servingLabel, setServingLabel] = useState('')
  const [mlText, setMlText] = useState('')
  /** Whether the ml field holds text the number input could not parse, which it reports as empty. */
  const [mlBadInput, setMlBadInput] = useState(false)
  /** The drink the estimate carried, as the Member has edited it; null once removed or when there was none. */
  const [drink, setDrink] = useState<EstimateDrink | null>(estimate?.drink ?? null)
  /** The drink's macro fields holding text that could not be read, as `macroBadInput` is for the food's. */
  const [drinkBadInput, setDrinkBadInput] = useState<Partial<Record<MacroKey, boolean>>>(() =>
    Object.fromEntries((estimate?.drink?.unreadable ?? []).map((key) => [key, true])),
  )
  const [estimated, setEstimated] = useState(estimate?.estimated ?? false)
  /** The Food created by a save whose logging then failed, with the fields it was saved with, so a retry brings it up to date rather than saving a second one. */
  const createdFood = useRef<{ id: nutrition.FoodId; fields: FoodFields } | null>(null)
  /** The fields the Member has typed in, whose messages show; the rest stay quiet until they do. */
  const [touched, setTouched] = useState<ReadonlySet<'name' | MacroKey>>(new Set())
  /** Whether Save has been tapped, after which every field's message shows. */
  const [saveTapped, setSaveTapped] = useState(false)
  const touch = (field: 'name' | MacroKey) => setTouched((previous) => new Set(previous).add(field))
  /** Whether a field's message shows: every one does once Save is tapped, before that only those the Member has touched. */
  const shows = (field: 'name' | MacroKey) => saveTapped || touched.has(field)
  const [saving, setSaving] = useState(false)
  const { formRef, onSaveFailed } = useFocusFirstInvalid()
  const drinkHeadingId = useId()
  const [error, setError] = useState<string | null>(null)

  /** What became of the barcode lookup: still asking, prefilled, or why the fields were left for typing. */
  const [lookup, setLookup] = useState<LookupStatus>(barcode !== undefined && lookUpProduct !== undefined ? 'asking' : 'none')
  const startName = useRef(name)
  /** Whether the Member has ticked or unticked Estimated, after which a late answer leaves it alone. */
  const estimatedTouched = useRef(false)

  useEffect(() => {
    if (barcode === undefined || lookUpProduct === undefined) return
    let current = true
    lookUpProduct(barcode).then(
      (product) => {
        if (!current) return
        if (product === undefined) return setLookup('unknown')
        // A prefill the Member did not type is not unsaved input: the form it makes is the new starting point.
        rebaseOnPrefill.current = latestSnapshot.current === initialSnapshot.current
        // The Member's own typing wins over what arrives late: only a field still as it started is filled.
        setName((typed) => (typed === startName.current ? product.name : typed))
        setMacroText((typed) => Object.fromEntries(MACROS.map(({ key }) => [key, typed[key] === '' && macroBadInputRef.current[key] !== true ? product.perServing[key] : typed[key]])) as MacroText)
        setServingLabel((typed) => (typed === '' ? (product.servingLabel ?? '') : typed))
        if (!estimatedTouched.current) setEstimated(true)
        setLookup('found')
      },
      () => current && setLookup('failed'),
    )
    return () => {
      current = false
    }
  }, [barcode, lookUpProduct])

  const formSnapshot = JSON.stringify([name, macroText, MACROS.map(({ key }) => macroBadInput[key] === true), saveAsFood, place, servingLabel, mlText, mlBadInput, estimated, drink, MACROS.map(({ key }) => drinkBadInput[key] === true)])
  const latestSnapshot = useRef(formSnapshot)
  latestSnapshot.current = formSnapshot
  /** The form as it started, or as an untouched form was left by a late prefill; unsaved input is whatever differs from it. */
  const initialSnapshot = useRef(formSnapshot)
  /** Set when a late prefill landed on a form the Member had not touched. */
  const rebaseOnPrefill = useRef(false)
  // Taken in the render the prefill lands in, so the guard never sees the prefilled form against the old start.
  if (lookup === 'found' && rebaseOnPrefill.current) {
    rebaseOnPrefill.current = false
    initialSnapshot.current = formSnapshot
  }
  const { leave, discardDialog } = useLeaveGuard(confirmDirty || formSnapshot !== initialSnapshot.current, { guardsRouter: true })

  const trimmedName = name.trim()
  const nameError = trimmedName === '' ? NAME_ERROR : undefined
  // Only Calories is required; a blank macro is saved as 0.
  const macroErrors = Object.fromEntries(
    MACROS.map(({ key }) => [key, macroError(macroText[key], key === CALORIES.key, macroBadInput[key] === true)]),
  ) as Record<MacroKey, string | undefined>
  const ml = parseMlPerServing(mlText, mlBadInput)
  const mlError = 'error' in ml ? ml.error : undefined
  const drinkErrors =
    drink === null
      ? undefined
      : {
          name: drink.name.trim() === '' ? NAME_ERROR : undefined,
          ml: drinkMlError(drink.ml),
          kcal: macroError(drink.kcal, true, drinkBadInput.kcal === true),
          proteinG: macroError(drink.proteinG, true, drinkBadInput.proteinG === true),
          carbsG: macroError(drink.carbsG, true, drinkBadInput.carbsG === true),
          fatG: macroError(drink.fatG, true, drinkBadInput.fatG === true),
        }
  const drinkValid = drinkErrors === undefined || Object.values(drinkErrors).every((message) => message === undefined)
  const valid = values !== undefined && drinkValid && mlError === undefined && nameError === undefined && MACROS.every(({ key }) => macroErrors[key] === undefined)

  async function handleSubmit(event: JSX.TargetedEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    if (!valid) {
      setSaveTapped(true)
      onSaveFailed()
      return
    }
    const perServing = toNutrition(macroText)
    setSaving(true)
    setError(null)
    try {
      const mlPerServing = 'ml' in ml ? ml.ml : undefined
      const volume = mlPerServing === undefined ? {} : { mlPerServing }
      let picked: Picked = { name: trimmedName, source: { kind: 'quick' }, perServing, ...volume, ...(estimated && { estimated: true as const }) }
      if (saveAsFood) {
        const foodFields: FoodFields = {
          name: trimmedName,
          ...(place.trim() !== '' && { place: place.trim() }),
          ...(servingLabel.trim() !== '' && { servingLabel: servingLabel.trim() }),
          perServing,
          ...volume,
          estimated,
          ...(itemId !== undefined && { itemId }),
        }
        const created = createdFood.current
        const reusesExisting = estimate !== undefined
        const found = reusesExisting ? findSameFood(await currentFoods(foods), foodFields) : undefined
        // The Food this form's own earlier attempt created is not "an existing Food" to reuse.
        const existing = found !== undefined && found.id !== created?.id ? found : undefined
        let foodId: nutrition.FoodId
        if (existing !== undefined) {
          foodId = existing.id
          if (created !== null) {
            // A first attempt saved a Food that the Member has since edited into a match for an existing one: drop it, so no duplicate is left.
            await foods.softDelete(created.id)
            createdFood.current = null
          }
          // Logged as picking that Food would: with its own Nutrition, label and Estimated mark.
          picked = {
            name: existing.name,
            source: { kind: 'food', foodId },
            perServing: existing.perServing,
            servingLabel: existing.servingLabel,
            // A Food with no volume of its own takes the one typed here, so the entry is still a Drink.
            ...((existing.mlPerServing ?? mlPerServing) !== undefined && { mlPerServing: existing.mlPerServing ?? mlPerServing }),
            ...(existing.estimated && { estimated: true as const }),
            // Only the Food's own link: an existing Food with no Item has no stock actions to offer, whatever Item this form was started from.
            ...(existing.itemId !== undefined && { itemId: existing.itemId }),
          }
        } else if (created === null) {
          foodId = await foods.add(foodFields)
          createdFood.current = { id: foodId, fields: foodFields }
        } else {
          foodId = created.id
          const { itemId: _linked, ...editable } = foodFields
          if (JSON.stringify(created.fields) !== JSON.stringify(foodFields)) {
            await foods.edit(foodId, {
              ...editable,
              place: foodFields.place ?? null,
              servingLabel: foodFields.servingLabel ?? null,
              mlPerServing: foodFields.mlPerServing ?? null,
            })
            createdFood.current = { id: foodId, fields: foodFields }
          }
        }
        if (existing === undefined) picked = { name: trimmedName, source: { kind: 'food', foodId }, perServing, ...volume, ...(estimated && { estimated: true as const }), ...(itemId !== undefined && { itemId }) }
      } else if (createdFood.current !== null) {
        // A first attempt saved a Food that the Member has since opted out of: drop it, so it is not left behind unlogged.
        await foods.softDelete(createdFood.current.id)
        createdFood.current = null
      }
      const foodEntryId = await logPicked(log, picked, values)
      let drinkEntryId: nutrition.LogEntryId | undefined
      try {
        drinkEntryId = drink === null ? undefined : await logDrink(drink)
      } catch (err) {
        // Neither is left logged, so a retry logs both from the form as it then is.
        await log.softDelete(foodEntryId)
        throw err
      }
      showLogged(log, stock, picked, values, foodEntryId, drinkEntryId === undefined ? [] : [drinkEntryId])
      onSaved()
    } catch (err) {
      setError(errorMessage(err, 'Could not save.'))
      setSaving(false)
    }
  }

  /** A decimal field; `onValue` is told when its text could not be parsed, which the input reports as empty. */
  const numberField = (key: string, label: string, value: string, error: string | undefined, onValue: (value: string, unparsed: boolean) => void) => (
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

  const macroField = ({ key, fieldLabel }: Macro) =>
    numberField(key, fieldLabel, macroText[key], shows(key) ? macroErrors[key] : undefined, (value, unparsed) => {
      touch(key)
      setMacroBadInput({ ...macroBadInput, [key]: unparsed })
      setMacroText({ ...macroText, [key]: value })
    })

  /** Logs the drink as its own Quick Entry of one Serving, with the food's day, time and Meal Type. */
  function logDrink(edited: EstimateDrink): Promise<nutrition.LogEntryId> {
    const ml = parseMlPerServing(edited.ml)
    if ('error' in ml || ml.ml === undefined || values === undefined) throw new Error('The drink is not valid.')
    const picked: Picked = {
      name: edited.name.trim(),
      source: { kind: 'quick' },
      perServing: drinkNutrition(edited),
      mlPerServing: ml.ml,
      // The link's own flag: the form's checkbox speaks for the food.
      ...(estimate?.estimated && { estimated: true as const }),
    }
    return logPicked(log, picked, { ...values, servings: toServings(1) })
  }

  return (
    <main class="screen log-quick">
      <BackArrow onClick={() => leave(onBack)} />
      <h2 class="screen-headline">Quick entry</h2>
      <form ref={formRef} class="stack" noValidate onSubmit={handleSubmit}>
        <TextField
          label="Name"
          value={name}
          onInput={(event) => {
            touch('name')
            setName(event.currentTarget.value)
          }}
          error={shows('name') ? nameError : undefined}
        />
        {macroField(CALORIES)}
        <div class="macro-row">{MACRO_ROW.map(macroField)}</div>
        <MlPerServingField
          value={mlText}
          error={saveTapped ? mlError : undefined}
          onInput={(value, unparsed) => {
            setMlBadInput(unparsed)
            setMlText(value)
          }}
        />
        <LookupNote status={lookup} />
        <Checkbox label="Save as food" checked={saveAsFood} disabled={itemId !== undefined} onChange={(event) => setSaveAsFood(event.currentTarget.checked)} />
        {saveAsFood && (
          <>
            <TextField label="Place (optional)" value={place} onInput={(event) => setPlace(event.currentTarget.value)} />
            <TextField
              label="Serving label (optional)"
              value={servingLabel}
              onInput={(event) => setServingLabel(event.currentTarget.value)}
            />
          </>
        )}
        <Checkbox label="Estimated" checked={estimated} onChange={(event) => {
            estimatedTouched.current = true
            setEstimated(event.currentTarget.checked)
          }} />
        {fields}
        {drink !== null && drinkErrors !== undefined && (
          <section class="stack" aria-labelledby={drinkHeadingId}>
            <hr class="section-divider" />
            <SectionHeading level={2} id={drinkHeadingId}>
              Drink
            </SectionHeading>
            <TextField label="Drink name" value={drink.name} onInput={(event) => setDrink({ ...drink, name: event.currentTarget.value })} error={saveTapped ? drinkErrors.name : undefined} />
            {numberField('ml', 'Drink ml', drink.ml, saveTapped ? drinkErrors.ml : undefined, (value) => setDrink({ ...drink, ml: value }))}
            {MACROS.map(({ key, label, unit }) =>
              numberField(key, `Drink ${label.toLowerCase()} (${unit})`, drink[key], saveTapped ? drinkErrors[key] : undefined, (value, unparsed) => {
                setDrinkBadInput({ ...drinkBadInput, [key]: unparsed })
                setDrink({ ...drink, [key]: value })
              }),
            )}
            <Button type="button" variant="text" onClick={() => setDrink(null)}>
              Remove drink
            </Button>
          </section>
        )}
        {error !== null && <p role="alert">{error}</p>}
        <Button type="submit" variant="filled" disabled={saving}>
          Save
        </Button>
      </form>
      {discardDialog}
    </main>
  )
}

import { useEffect, useRef, useState } from 'preact/hooks'
import type { JSX } from 'preact'
import { core, nutrition } from 'data-platform'
import { Button } from 'household-ui/ui/Button.tsx'
import { Checkbox } from 'household-ui/ui/Checkbox.tsx'
import { Select } from 'household-ui/ui/Select.tsx'
import { TextField } from 'household-ui/ui/TextField.tsx'
import { BackArrow } from '../BackArrow.tsx'
import { useFocusFirstInvalid } from '../use-focus-first-invalid.ts'
import { errorMessage } from '../error-message.ts'
import { showDeletedWithUndo } from '../show-deleted-with-undo.ts'
import { useLeaveGuard } from '../use-leave-guard.tsx'
import { MACRO_ERROR, NAME_ERROR } from '../food-field-errors.ts'
import { MACROS, type MacroKey } from '../macros.ts'
import { MlPerServingField } from '../MlPerServingField.tsx'
import { parseMlPerServing } from '../ml-per-serving.ts'
import { parseOptionalPositive } from '../optional-positive.ts'
import type { ProductLookup } from '../open-food-facts/open-food-facts.ts'
import { LookupNote, type LookupStatus } from '../open-food-facts/LookupNote.tsx'
import type { FoodChanges, FoodFields, FoodItem, Foods, SavedFood } from '../foods/foods.ts'

type Errors = Partial<Record<'name' | 'gramsPerServing' | 'mlPerServing' | MacroKey, string>>
/** Macro, grams per Serving and ml per Serving fields whose input holds text the number field could not parse, which it reports as empty. */
type BadInput = Partial<Record<'gramsPerServing' | 'mlPerServing' | MacroKey, true>>

/** What the form's fields hold, as the text typed into them. */
interface Draft {
  name: string
  place: string
  servingLabel: string
  macros: Record<MacroKey, string>
  /** The volume per Serving, or empty when the Food is not a Drink. */
  mlPerServing: string
  /** The mass of one Serving in grams, or empty when it is not known. */
  gramsPerServing: string
  estimated: boolean
  /** The id of the linked Item, or empty for none. */
  itemId: string
}

/** The changes that make a Food read as `fields`: a place, serving label, grams per Serving or volume left out is cleared. */
function toChanges({ place, servingLabel, mlPerServing, gramsPerServing, itemId, ...rest }: FoodFields): FoodChanges {
  return { ...rest, place: place ?? null, servingLabel: servingLabel ?? null, mlPerServing: mlPerServing ?? null, gramsPerServing: gramsPerServing ?? null, itemId: itemId ?? null }
}

export interface FoodFormProps {
  foods: Foods
  /** The Food being edited; without one the form adds a new Food. */
  food?: SavedFood
  /** The live Items this Food may be linked to: those no other Food has. The Food's own Item, and the one picked in the form, are offered even when missing from here. */
  items: readonly FoodItem[]
  /** Looks a barcode up; with it, a new Food's fields are prefilled from the first barcode of the Item the Member picks. */
  lookUpProduct?: ProductLookup
  /** Called when the form is done: after a save or delete, or when the Member backs out, which with unsaved changes needs their agreement to discard them. */
  onDone: () => void
}

/** The form for a Food's fields: name, place, serving label, per-Serving Nutrition, its grams per Serving, its volume per Serving if it is a Drink, and whether it is Estimated, and the Item it is made from. */
export function FoodForm({ foods, food, items, lookUpProduct, onDone }: FoodFormProps) {
  /** The fields as loaded, which unsaved changes are measured against. */
  const initial: Draft = {
    name: food?.name ?? '',
    place: food?.place ?? '',
    servingLabel: food?.servingLabel ?? '',
    macros: Object.fromEntries(MACROS.map(({ key }) => [key, food === undefined ? '' : String(food.perServing[key])])) as Record<MacroKey, string>,
    mlPerServing: food?.mlPerServing === undefined ? '' : String(food.mlPerServing),
    gramsPerServing: food?.gramsPerServing === undefined ? '' : String(food.gramsPerServing),
    estimated: food?.estimated ?? false,
    itemId: food?.itemId ?? '',
  }
  const [draft, setDraft] = useState<Draft>(initial)
  /** The Food's own link and the draft's that `items` does not hold: offered all the same, so the Member can see and clear them. */
  const unavailable = [...new Set([initial.itemId, draft.itemId])].filter((id) => id !== '' && !items.some((item) => item.id === id))
  const itemOptions: readonly (Omit<FoodItem, 'id'> & { id: string })[] = [...unavailable.map((id) => ({ id, name: 'Unavailable item' })), ...items]
  const [badInput, setBadInput] = useState<BadInput>({})
  const [errors, setErrors] = useState<Errors>({})
  const [saving, setSaving] = useState(false)
  const { formRef, onSaveFailed } = useFocusFirstInvalid()
  const [saveError, setSaveError] = useState<string | null>(null)
  /** What became of the barcode lookup: still asking, prefilled, or why the fields were left for typing. */
  const [lookup, setLookup] = useState<LookupStatus>('none')
  /** Whether the Member has ticked or unticked Estimated, after which a late answer leaves it alone. */
  const estimatedTouched = useRef(false)
  /** What the lookup put in the fields, so a later pick takes back what it filled and nothing the Member typed. */
  const prefilled = useRef<{ name: string; servingLabel: string; macros: Record<MacroKey, string>; estimated: boolean } | null>(null)

  // Only a new Food is prefilled: an existing Food's values are not overwritten by picking an Item.
  useEffect(() => {
    const previous = prefilled.current
    prefilled.current = null
    if (previous !== null) {
      // A field still holding what the lookup put there goes back to empty; one the Member has changed stays.
      setDraft((typed) => ({
        ...typed,
        name: typed.name === previous.name ? '' : typed.name,
        servingLabel: typed.servingLabel === previous.servingLabel ? '' : typed.servingLabel,
        macros: Object.fromEntries(MACROS.map(({ key }) => [key, typed.macros[key] === previous.macros[key] ? '' : typed.macros[key]])) as Record<MacroKey, string>,
        estimated: previous.estimated && !estimatedTouched.current ? false : typed.estimated,
      }))
    }
    const barcode = food === undefined ? itemOptions.find((item) => item.id === draft.itemId)?.barcodes?.[0] : undefined
    if (barcode === undefined || lookUpProduct === undefined) return setLookup('none')
    let current = true
    setLookup('asking')
    lookUpProduct(barcode).then(
      (product) => {
        if (!current) return
        if (product === undefined) return setLookup('unknown')
        // The Member's own typing wins over what arrives late: only a field still empty is filled.
        setDraft((typed) => {
          const filled = {
            name: typed.name === '' ? product.name : '',
            servingLabel: typed.servingLabel === '' ? (product.servingLabel ?? '') : '',
            macros: Object.fromEntries(MACROS.map(({ key }) => [key, typed.macros[key] === '' ? product.perServing[key] : ''])) as Record<MacroKey, string>,
            estimated: !estimatedTouched.current && !typed.estimated,
          }
          prefilled.current = filled
          return {
            ...typed,
            name: typed.name === '' ? product.name : typed.name,
            servingLabel: typed.servingLabel === '' ? (product.servingLabel ?? '') : typed.servingLabel,
            macros: Object.fromEntries(MACROS.map(({ key }) => [key, typed.macros[key] === '' ? product.perServing[key] : typed.macros[key]])) as Record<MacroKey, string>,
            estimated: estimatedTouched.current ? typed.estimated : true,
          }
        })
        setLookup('found')
      },
      () => current && setLookup('failed'),
    )
    return () => {
      current = false
    }
  }, [draft.itemId, lookUpProduct])

  const dirty = Object.keys(badInput).length > 0 || JSON.stringify(draft) !== JSON.stringify(initial)
  const { leave, discardDialog } = useLeaveGuard(dirty, { guardsRouter: true })

  /** The message for each field that cannot be saved, or the Food the fields stand for when all can. */
  function parse(): { errors: Errors } | { fields: FoodFields } {
    const found: Errors = {}
    if (draft.name.trim() === '') found.name = NAME_ERROR
    for (const { key } of MACROS) {
      const text = draft.macros[key].trim()
      const value = Number(text)
      if (badInput[key] === true || text === '' || !Number.isFinite(value) || value < 0) found[key] = MACRO_ERROR
    }
    const grams = parseOptionalPositive(draft.gramsPerServing, badInput.gramsPerServing === true)
    if ('error' in grams) found.gramsPerServing = grams.error
    const ml = parseMlPerServing(draft.mlPerServing, badInput.mlPerServing === true)
    if ('error' in ml) found.mlPerServing = ml.error
    if (Object.keys(found).length > 0) return { errors: found }
    const { place, servingLabel } = draft
    return {
      fields: {
        name: draft.name.trim(),
        ...(place.trim() !== '' && { place: place.trim() }),
        ...(servingLabel.trim() !== '' && { servingLabel: servingLabel.trim() }),
        // Every macro passed validation above, so each converts.
        perServing: Object.fromEntries(MACROS.map(({ key, fromNumber }) => [key, fromNumber(Number(draft.macros[key]))])) as unknown as nutrition.Nutrition,
        ...('ml' in ml && ml.ml !== undefined && { mlPerServing: ml.ml }),
        ...('value' in grams && grams.value !== undefined && { gramsPerServing: nutrition.positiveGrams(grams.value) }),
        estimated: draft.estimated,
        ...(draft.itemId !== '' && { itemId: core.itemId(draft.itemId) }),
      },
    }
  }

  async function handleDelete() {
    if (saving || food === undefined) return
    setSaveError(null)
    setSaving(true)
    try {
      await foods.softDelete(food.id)
      const { id, name } = food
      showDeletedWithUndo(name, () => foods.restore(id))
      onDone()
    } catch (error) {
      setSaveError(errorMessage(error, 'Could not delete.'))
      setSaving(false)
    }
  }

  async function handleSubmit(event: JSX.TargetedEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    const parsed = parse()
    if ('errors' in parsed) {
      setErrors(parsed.errors)
      onSaveFailed()
      return
    }
    setErrors({})
    setSaveError(null)
    setSaving(true)
    try {
      if (food === undefined) await foods.add(parsed.fields)
      else await foods.edit(food.id, toChanges(parsed.fields))
      onDone()
    } catch (error) {
      setSaveError(errorMessage(error, 'Could not save.'))
      setSaving(false)
    }
  }

  return (
    <main class="screen food-form">
      <BackArrow onClick={() => leave(onDone)} />
      <form ref={formRef} class="stack" noValidate onSubmit={handleSubmit}>
        <TextField label="Name" value={draft.name} error={errors.name} onInput={(event) => setDraft({ ...draft, name: event.currentTarget.value })} />
        <TextField label="Place (optional)" value={draft.place} onInput={(event) => setDraft({ ...draft, place: event.currentTarget.value })} />
        <TextField label="Serving label (optional)" value={draft.servingLabel} onInput={(event) => setDraft({ ...draft, servingLabel: event.currentTarget.value })} />
        <h2 class="ui-section-heading">Per serving</h2>
        {MACROS.map(({ key, fieldLabel }) => (
          <TextField
            key={key}
            label={fieldLabel}
            type="number"
            inputMode="decimal"
            step="any"
            value={draft.macros[key]}
            error={errors[key]}
            onInput={(event) => {
              const { value, validity } = event.currentTarget
              setBadInput((previous) => {
                const next = { ...previous }
                if (value === '' && validity.badInput) next[key] = true
                else delete next[key]
                return next
              })
              setDraft({ ...draft, macros: { ...draft.macros, [key]: value } })
            }}
          />
        ))}
        <TextField
          label="grams per serving (optional)"
          type="number"
          inputMode="decimal"
          step="any"
          value={draft.gramsPerServing}
          error={errors.gramsPerServing}
          onInput={(event) => {
            const { value, validity } = event.currentTarget
            setBadInput((previous) => {
              const next = { ...previous }
              if (value === '' && validity.badInput) next.gramsPerServing = true
              else delete next.gramsPerServing
              return next
            })
            setDraft({ ...draft, gramsPerServing: value })
          }}
        />
        <MlPerServingField
          value={draft.mlPerServing}
          error={errors.mlPerServing}
          onInput={(value, unparsed) => {
            setBadInput((previous) => {
              const next = { ...previous }
              if (unparsed) next.mlPerServing = true
              else delete next.mlPerServing
              return next
            })
            setDraft({ ...draft, mlPerServing: value })
          }}
        />
        <LookupNote status={lookup} />
        {itemOptions.length > 0 && (
          <>
            <Select
              label="Catalogue item"
              aria-describedby="food-item-hint"
              value={draft.itemId}
              onChange={(event) => setDraft({ ...draft, itemId: event.currentTarget.value })}
            >
              <option value="">None</option>
              {itemOptions.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </Select>
            <p id="food-item-hint" class="field-hint">Link this food to an item in your Catalogue.</p>
          </>
        )}
        <Checkbox label="Estimated" checked={draft.estimated} onChange={(event) => {
            estimatedTouched.current = true
            setDraft({ ...draft, estimated: event.currentTarget.checked })
          }} />
        {saveError !== null && <p role="alert">{saveError}</p>}
        <Button type="submit" variant="filled" disabled={saving}>
          Save
        </Button>
      </form>
      {food !== undefined && (
        <div class="destructive-action">
          <Button variant="text" destructive disabled={saving} onClick={handleDelete}>
            Delete
          </Button>
        </div>
      )}
      {discardDialog}
    </main>
  )
}

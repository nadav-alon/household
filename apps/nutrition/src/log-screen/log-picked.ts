import type { core, nutrition } from 'data-platform'
import { showSnackbar } from 'household-ui/ui/Snackbar.tsx'
import { undoAction } from '../undo-action.ts'
import { errorMessage } from '../error-message.ts'
import { nextStockAction, type Items, type SavedItem } from '../items/items.ts'
import { mealTypeLabel } from '../log/meal-type-label.ts'
import type { Day } from '../day.ts'
import type { SavedFood } from '../foods/foods.ts'
import type { LogStore } from '../log/log-store.ts'
import { rescaleNutrition } from '../log/rescale.ts'
import { servings } from '../log/servings.ts'
import type { ConfirmValues } from './confirm-fields.tsx'

/** A thing chosen to log: what a Log Entry snapshots, with the Nutrition of one Serving. */
export interface Picked {
  readonly name: string
  readonly source: nutrition.LogEntrySource
  readonly perServing: nutrition.Nutrition
  readonly servingLabel?: string
  /** The volume of one Serving when it is a Drink; the Log Entry snapshots it. */
  readonly mlPerServing?: nutrition.Milliliters
  /** The mass of one Serving in grams, when the Food has it; the confirm step then accepts grams. */
  readonly gramsPerServing?: nutrition.PositiveGrams
  /** The Nutrition is an estimate: a Food's Estimated flag, or a Quick Entry's own. The Log Entry keeps it. */
  readonly estimated?: true
  /** The Catalogue Item the Food being logged is linked to; its stock actions are offered once the entry is logged. */
  readonly itemId?: core.ItemId
}

/** The confirm step's subject for a saved Food. */
export function pickedFood(food: SavedFood): Picked {
  return {
    name: food.name,
    source: { kind: 'food', foodId: food.id },
    perServing: food.perServing,
    servingLabel: food.servingLabel,
    ...(food.mlPerServing !== undefined && { mlPerServing: food.mlPerServing }),
    ...(food.gramsPerServing !== undefined && { gramsPerServing: food.gramsPerServing }),
    ...(food.estimated && { estimated: true as const }),
    ...(food.itemId !== undefined && { itemId: food.itemId }),
  }
}

/** Where the snackbar after logging finds the Items it offers stock actions for. */
export interface Stock {
  items: Items
  /** The Items as they are now: the snackbar outlives the render that offered it. */
  current: () => readonly SavedItem[]
}

/** What both steps after choosing take: where to log, and how to leave. */
export interface LogStepProps {
  log: LogStore
  stock: Stock
  day: Day
  now: Date
  /** Called once the entry is saved. */
  onSaved: () => void
  /** Called to go back to choosing. */
  onBack: () => void
}

/** Logs `picked` with the confirm values, its Nutrition scaled from one Serving to the servings eaten. */
export function logPicked(log: LogStore, picked: Picked, values: ConfirmValues): Promise<nutrition.LogEntryId> {
  return log.create({
    name: picked.name,
    source: picked.source,
    nutrition: rescaleNutrition(picked.perServing, servings(1), values.servings),
    ...(picked.estimated && { estimated: true as const }),
    ...(picked.mlPerServing !== undefined && { mlPerServing: picked.mlPerServing }),
    ...(picked.gramsPerServing !== undefined && { gramsPerServing: picked.gramsPerServing }),
    ...values,
  })
}

/**
 * Logs `picked` with the confirm values and, when given, one Serving of `drink` as its own entry with the
 * same eaten time and Meal Type, then tells the Member. When the drink fails to save neither is left
 * logged, so a retry logs both.
 */
export async function logWithDrink(log: LogStore, stock: Stock, picked: Picked, values: ConfirmValues, drink: Picked | undefined): Promise<void> {
  const id = await logPicked(log, picked, values)
  let drinkId: nutrition.LogEntryId | undefined
  try {
    drinkId = drink === undefined ? undefined : await logPicked(log, drink, { ...values, servings: servings(1) })
  } catch (err) {
    await log.softDelete(id)
    throw err
  }
  showLogged(log, stock, picked, values, id, drinkId === undefined ? [] : [drinkId])
}

/** What the snackbar says after logging `name`, so every way of logging answers alike. */
export function loggedText(name: string, mealType: ConfirmValues['mealType']): string {
  return `Logged ${name} to ${mealTypeLabel(mealType)}`
}

/**
 * Tells the user `picked` was logged under `values`' Meal Type, with an Undo that soft-deletes entry `id`, and with
 * it every entry in `alsoUndo`: those logged by the same save. When
 * `picked` is a Food linked to an Item that is not out, the Item's next stock action is offered beside Undo. The
 * snackbar outlives the step that logged, so a failure is reported on the snackbar, not in screen state.
 */
export function showLogged(log: LogStore, stock: Stock, picked: Picked, values: ConfirmValues, id: nutrition.LogEntryId, alsoUndo: readonly nutrition.LogEntryId[] = []): void {
  const item = picked.itemId === undefined ? undefined : stock.current().find((candidate) => candidate.id === picked.itemId)
  const next = item === undefined ? undefined : nextStockAction(item.state)
  showSnackbar({
    text: loggedText(picked.name, values.mealType),
    action: undoAction(async () => {
      await log.softDelete(id)
      for (const other of alsoUndo) await log.softDelete(other)
    }),
    ...(item !== undefined && next !== undefined && {
      secondaryAction: {
        label: next.label,
        onAction: () => {
          // The Item may have moved since the snackbar was offered; a stale transition is not written.
          if (stock.current().find((candidate) => candidate.id === item.id)?.state !== item.state) return
          void stock.items.setState(item.id, next.state).catch((err: unknown) => showSnackbar({ text: errorMessage(err, 'Could not update stock.') }))
        },
      },
    }),
  })
}

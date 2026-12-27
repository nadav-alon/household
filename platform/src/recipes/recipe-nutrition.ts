import type { ItemId } from "../core/index.ts";
import { kcal, grams, scaleNutrition, type Grams, type Nutrition } from "../nutrition/nutrition.ts";
import type { Food } from "../nutrition/food.ts";
import type { Ingredient, Recipe } from "./recipe.ts";

/** The Items of the Catalogue by id; a soft-deleted one carries `deletedAt`. */
export type ItemsById = ReadonlyMap<ItemId, { readonly deletedAt?: unknown }>;

/** What of a Food adds up into a Recipe's Nutrition: one Serving's Nutrition, how much a Serving weighs or holds, and how much a tablespoon of it weighs. */
export type FoodAmounts = Pick<Food, "perServing" | "gramsPerServing" | "gramsPerTbsp" | "mlPerServing">;

/** The live Foods by the Item each is made from. */
export type FoodsByItemId = ReadonlyMap<ItemId, FoodAmounts>;

/** No Foods at all, for a Recipe whose Foods are not wanted. */
export const NO_FOODS: FoodsByItemId = new Map();

export type NutritionBlockerReason = "no item" | "item gone" | "no food" | "no quantity" | "no grams" | "no grams per tbsp" | "unit does not convert"

/** An Ingredient that keeps the computed Nutrition from being complete, with why. */
export interface NutritionBlocker {
  readonly ingredient: Ingredient
  readonly reason: NutritionBlockerReason
}

export type ComputedNutrition =
  | { readonly kind: "complete"; readonly perServing: Nutrition }
  | { readonly kind: "blocked"; readonly blockers: readonly NutritionBlocker[]; readonly servingsMissing: boolean }

declare const foodServingsBrand: unique symbol
/** An amount measured in Servings of a Food (not grams, ml or Recipe Servings). */
type FoodServings = number & { readonly [foodServingsBrand]: true }
const foodServings = (value: number) => value as FoodServings

/** How much of which Food one Ingredient amounts to, or the reason it cannot be told. */
type Amount = { readonly food: FoodAmounts; readonly servings: FoodServings } | { readonly reason: NutritionBlockerReason }

declare const tablespoonsBrand: unique symbol
/** A count of level tablespoons, at least 0 and finite. */
type Tablespoons = number & { readonly [tablespoonsBrand]: true }
const isTablespoons = (value: number): value is Tablespoons => Number.isFinite(value) && value >= 0
function tablespoons(value: number): Tablespoons {
  if (!isTablespoons(value)) throw new Error(`Not Tablespoons: ${JSON.stringify(value)}`)
  return value
}

const TSP_PER_TBSP = 3
const ML_PER_TBSP = 15

/** `mass` of a Food as Servings, when the mass of its Serving is known. */
function byGrams(food: FoodAmounts, mass: Grams): Amount {
  if (food.gramsPerServing === undefined) return { reason: "no grams" }
  return { food, servings: foodServings(mass / food.gramsPerServing) }
}

/** `count` of a Food as Servings, through its mass. */
function byTablespoons(food: FoodAmounts, count: Tablespoons): Amount {
  if (food.gramsPerTbsp === undefined) return { reason: "no grams per tbsp" }
  return byGrams(food, grams(count * food.gramsPerTbsp))
}

function amountOf(ingredient: Ingredient, items: ItemsById, foods: FoodsByItemId): Amount {
  if (ingredient.itemId === undefined) return { reason: "no item" }
  const item = items.get(ingredient.itemId)
  if (item === undefined || item.deletedAt !== undefined) return { reason: "item gone" }
  const food = foods.get(ingredient.itemId)
  if (food === undefined) return { reason: "no food" }
  const { quantity, unit } = ingredient
  if (quantity === undefined) return { reason: "no quantity" }
  switch (unit) {
    case "piece":
      return { food, servings: foodServings(quantity) }
    case "g":
    case "kg":
      return byGrams(food, grams(unit === "kg" ? quantity * 1000 : quantity))
    case "tsp":
      return byTablespoons(food, tablespoons(quantity / TSP_PER_TBSP))
    case "tbsp":
      return byTablespoons(food, tablespoons(quantity))
    case "ml":
    case "l": {
      const volume = unit === "l" ? quantity * 1000 : quantity
      if (food.mlPerServing === undefined) return byTablespoons(food, tablespoons(volume / ML_PER_TBSP))
      return { food, servings: foodServings(volume / food.mlPerServing) }
    }
    default:
      return { reason: "unit does not convert" }
  }
}

/**
 * The Recipe's Nutrition per Serving added up from its Ingredients' Items' Foods.
 *
 * - g and kg convert through the Food's grams per Serving.
 * - tbsp converts through its grams per tablespoon and then grams per Serving; tsp is a third of a tbsp.
 * - ml and l convert through its ml per Serving or, without one, as 15 ml to a tablespoon.
 * - A piece is one Serving.
 * - cup and a quantity with no unit do not convert.
 *
 * Assumed Ingredients are staples taken as at home and add nothing. Complete only when something was
 * added up, every Ingredient converts, and the Recipe has Servings to divide by.
 */
export function computeNutrition(recipe: Recipe, items: ItemsById, foods: FoodsByItemId): ComputedNutrition {
  const blockers: NutritionBlocker[] = []
  let counted = 0
  let total = { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 }
  for (const ingredient of recipe.ingredients) {
    if (ingredient.assumed === true) continue
    const amount = amountOf(ingredient, items, foods)
    if ("reason" in amount) {
      blockers.push({ ingredient, reason: amount.reason })
      continue
    }
    const { food, servings } = amount
    total = {
      kcal: total.kcal + food.perServing.kcal * servings,
      proteinG: total.proteinG + food.perServing.proteinG * servings,
      carbsG: total.carbsG + food.perServing.carbsG * servings,
      fatG: total.fatG + food.perServing.fatG * servings,
    }
    counted++
  }
  // Nothing was added up, so there is no computed value, and nothing for the person to fix.
  if (counted === 0 && blockers.length === 0) return { kind: "blocked", blockers, servingsMissing: false }
  const servingsMissing = recipe.servings === undefined
  if (blockers.length > 0 || recipe.servings === undefined) return { kind: "blocked", blockers, servingsMissing }
  return {
    kind: "complete",
    perServing: scaleNutrition(
      { kcal: kcal(total.kcal), proteinG: grams(total.proteinG), carbsG: grams(total.carbsG), fatG: grams(total.fatG) },
      1 / recipe.servings,
    ),
  }
}

/** The Nutrition a Recipe shows, and where it comes from. */
export type ShownNutrition =
  | { readonly from: "source" | "computed" | "estimate"; readonly perServing: Nutrition }
  | { readonly from: "none"; readonly blockers: readonly NutritionBlocker[]; readonly servingsMissing: boolean }

/** Entered `source` first, then a complete computed value, then entered `estimate`. */
export function shownNutrition(recipe: Recipe, items: ItemsById, foods: FoodsByItemId): ShownNutrition {
  const entered = recipe.nutrition
  if (entered?.kind === "source") return { from: "source", perServing: entered.perServing }
  const computed = computeNutrition(recipe, items, foods)
  if (computed.kind === "complete") return { from: "computed", perServing: computed.perServing }
  if (entered !== undefined) return { from: "estimate", perServing: entered.perServing }
  return { from: "none", blockers: computed.blockers, servingsMissing: computed.servingsMissing }
}

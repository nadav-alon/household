import { nutrition, type core, type recipes } from 'data-platform'
import type { ItemsById } from './makeability.ts'

/** The live Foods by the Item each is made from. */
export type FoodsByItemId = ReadonlyMap<core.ItemId, nutrition.Food>

export type NutritionBlockerReason = 'no item' | 'no food' | 'no quantity' | 'no grams' | 'no ml' | 'unit does not convert'

/** An Ingredient that keeps the computed Nutrition from being complete, with why. */
export interface NutritionBlocker {
  readonly ingredient: recipes.Ingredient
  readonly reason: NutritionBlockerReason
}

export type ComputedNutrition =
  | { readonly kind: 'complete'; readonly perServing: nutrition.Nutrition }
  | { readonly kind: 'blocked'; readonly blockers: readonly NutritionBlocker[]; readonly servingsMissing: boolean }

/** The Servings of the Food one Ingredient amounts to, or the reason it cannot be told. */
function foodServings(ingredient: recipes.Ingredient, items: ItemsById, foods: FoodsByItemId): number | NutritionBlockerReason {
  const item = ingredient.itemId === undefined ? undefined : items.get(ingredient.itemId)
  if (ingredient.itemId === undefined || item === undefined || item.deletedAt !== undefined) return 'no item'
  const food = foods.get(ingredient.itemId)
  if (food === undefined) return 'no food'
  const { quantity, unit } = ingredient
  if (quantity === undefined) return 'no quantity'
  switch (unit) {
    case 'piece':
      return quantity
    case 'g':
    case 'kg': {
      if (food.gramsPerServing === undefined) return 'no grams'
      return (unit === 'kg' ? quantity * 1000 : quantity) / food.gramsPerServing
    }
    case 'ml':
    case 'l': {
      if (food.mlPerServing === undefined) return 'no ml'
      return (unit === 'l' ? quantity * 1000 : quantity) / food.mlPerServing
    }
    default:
      return 'unit does not convert'
  }
}

/**
 * The Recipe's Nutrition per Serving added up from its Ingredients' Items' Foods: g and kg through the
 * Food's grams per Serving, ml and l through its ml per Serving, a piece as one Serving; tsp, tbsp, cup
 * and a quantity with no unit do not convert. Complete only when every Ingredient converts and the
 * Recipe has Servings to divide by.
 */
export function computeNutrition(recipe: recipes.Recipe, items: ItemsById, foods: FoodsByItemId): ComputedNutrition {
  const blockers: NutritionBlocker[] = []
  let total = { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 }
  for (const ingredient of recipe.ingredients) {
    const servings = foodServings(ingredient, items, foods)
    if (typeof servings === 'string') {
      blockers.push({ ingredient, reason: servings })
      continue
    }
    const food = foods.get(ingredient.itemId!)!
    total = {
      kcal: total.kcal + food.perServing.kcal * servings,
      proteinG: total.proteinG + food.perServing.proteinG * servings,
      carbsG: total.carbsG + food.perServing.carbsG * servings,
      fatG: total.fatG + food.perServing.fatG * servings,
    }
  }
  const servingsMissing = recipe.servings === undefined
  if (blockers.length > 0 || recipe.servings === undefined) return { kind: 'blocked', blockers, servingsMissing }
  return {
    kind: 'complete',
    perServing: nutrition.scaleNutrition(
      { kcal: nutrition.kcal(total.kcal), proteinG: nutrition.grams(total.proteinG), carbsG: nutrition.grams(total.carbsG), fatG: nutrition.grams(total.fatG) },
      1 / recipe.servings,
    ),
  }
}

/** The Nutrition a Recipe shows, and where it comes from. */
export type ShownNutrition =
  | { readonly from: 'source' | 'computed' | 'estimate'; readonly perServing: nutrition.Nutrition }
  | { readonly from: 'none'; readonly blockers: readonly NutritionBlocker[]; readonly servingsMissing: boolean }

/** Entered `source` first, then a complete computed value, then entered `estimate`. */
export function shownNutrition(recipe: recipes.Recipe, items: ItemsById, foods: FoodsByItemId): ShownNutrition {
  const entered = recipe.nutrition
  if (entered?.kind === 'source') return { from: 'source', perServing: entered.perServing }
  const computed = computeNutrition(recipe, items, foods)
  if (computed.kind === 'complete') return { from: 'computed', perServing: computed.perServing }
  if (entered !== undefined) return { from: 'estimate', perServing: entered.perServing }
  return { from: 'none', blockers: computed.blockers, servingsMissing: computed.servingsMissing }
}

import { recipes } from 'data-platform'
import type { SavedFood } from '../foods/foods.ts'
import type { SavedItem } from '../items/items.ts'
import type { RecipeLink } from '../recipe-link.ts'
import type { SavedRecipe } from '../recipes/recipes.ts'

/** A Recipe the Member can log: what to hand the confirm step, and whether it still lacks Servings. */
export interface RecipeRow {
  id: recipes.RecipeId
  /** The Recipe as the Log link hands it over: its title and the Nutrition per Serving it shows. */
  link: RecipeLink
  /** Whether the Recipe has no Servings yet, which logging it asks for first. */
  servingsMissing: boolean
}

/**
 * The Recipes that have Nutrition to log, in the order given. A Recipe's Nutrition is the one the recipes app shows:
 * entered from its source, else added up from its Ingredients' Items' Foods, else entered as an estimate. One with
 * none of these is left out.
 */
export function recipeRows(saved: readonly SavedRecipe[], items: readonly SavedItem[], foods: readonly SavedFood[]): readonly RecipeRow[] {
  return saved.flatMap((one) => recipeRow(one, items, foods) ?? [])
}

/** The row for one Recipe, or undefined when it has no Nutrition to log. */
export function recipeRow({ id, recipe }: SavedRecipe, items: readonly SavedItem[], foods: readonly SavedFood[]): RecipeRow | undefined {
  // `items.watch` lists live Items only, and the empty value carries no `deletedAt`, so every listed Item counts as live.
  const itemsById = new Map(items.map((item) => [item.id, {}]))
  const foodsByItemId = new Map(foods.flatMap((food) => (food.itemId === undefined ? [] : [[food.itemId, food] as const])))
  const shown = recipes.shownNutrition(recipe, itemsById, foodsByItemId)
  if (shown.from === 'none') return undefined
  return { id, link: { name: recipe.title, perServing: shown.perServing, estimated: shown.from === 'estimate' }, servingsMissing: recipe.servings === undefined }
}

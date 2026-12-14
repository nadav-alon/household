import type { recipes } from 'data-platform'

/** A live Recipe with the id it is stored under. */
export interface SavedRecipe {
  id: recipes.RecipeId
  recipe: recipes.Recipe
}

/** The Household's Recipes, owned by the recipes app; read here, and a Recipe's Servings are saved when the Member logs one that has none. */
export interface Recipes {
  /**
   * Calls `listener` with every live Recipe, ordered by title, and again after each change. The first
   * call is the current list, so an empty list means the Household has no Recipes. A listening failure is
   * passed to `onError`, after which no more lists arrive. Returns how to stop.
   */
  watch(listener: (recipes: readonly SavedRecipe[]) => void, onError?: (error: Error) => void): () => void
  /** Saves the Recipe's Servings, a whole number above zero. Offline the write is held by the cache and settles when the network returns. Rejects when the write fails. */
  setServings(id: recipes.RecipeId, servings: number): Promise<void>
}

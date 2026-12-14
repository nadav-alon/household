import { recipes } from 'data-platform'
import type { Recipes, SavedRecipe } from './recipes.ts'

/** An in-memory `Recipes` the test fills with `seed`. */
export interface FakeRecipes extends Recipes {
  /** Adds a live Recipe, with the fields it needs filled in around `fields`, and returns its id. */
  seed(fields: Partial<recipes.Recipe> & { title: string }): recipes.RecipeId
}

/** An in-memory `Recipes`, for tests of everything that reads the Household's Recipes. */
export function fakeRecipes(): FakeRecipes {
  const saved: SavedRecipe[] = []
  const listeners = new Set<(list: readonly SavedRecipe[]) => void>()
  const live = () => [...saved].sort((a, b) => a.recipe.title.localeCompare(b.recipe.title))
  const notify = () => {
    for (const listener of listeners) listener(live())
  }
  return {
    seed(fields) {
      const id = recipes.recipeId(`recipe-${saved.length + 1}`)
      saved.push({ id, recipe: { ingredients: [], prepSteps: [], steps: [], ...fields } })
      notify()
      return id
    },
    async setServings(id, servings) {
      const index = saved.findIndex((candidate) => candidate.id === id)
      if (index === -1) throw new Error(`No Recipe ${id}`)
      // Replaced, not mutated, so a list already handed to a listener keeps the Servings it had.
      saved[index] = { id, recipe: { ...saved[index]!.recipe, servings } }
      notify()
    },
    watch(listener) {
      listeners.add(listener)
      listener(live())
      return () => listeners.delete(listener)
    },
  }
}

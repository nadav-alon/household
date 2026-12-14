import type { core, nutrition } from 'data-platform'

/** A live Food made from an Item, as Recipes reads it to add up a Recipe's Nutrition. */
export interface WatchedFood {
  readonly itemId: core.ItemId
  readonly food: nutrition.Food
}

/** Recipes' read-only door to the Household's Foods; it never writes one. */
export interface FoodsPort {
  /**
   * Calls `onFoods` with every live Food that names an Item, now and on each change. A Food that fails
   * `foodSchema` is skipped and logged. `onError` is only for a failed read, which ends the watch.
   */
  watchFoods(onFoods: (foods: readonly WatchedFood[]) => void, onError: (error: unknown) => void): () => void
}

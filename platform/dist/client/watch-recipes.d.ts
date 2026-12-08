import { collection, onSnapshot, type Firestore, type Unsubscribe } from "firebase/firestore";
import { type Recipe, type RecipeId } from "../recipes/recipe.ts";
/** A live Recipe with the id of its document. */
export type WatchedRecipe = {
    readonly id: RecipeId;
    readonly recipe: Recipe;
};
/** The calls `watchRecipes` makes, injectable so a test can observe them. */
export type WatchRecipesDeps = {
    readonly collection: typeof collection;
    readonly onSnapshot: typeof onSnapshot;
    readonly warn: (message: string) => void;
};
/**
 * Calls `onChange` with the Household's live Recipes, ordered by title, now and on every change.
 * A soft-deleted Recipe is left out. A document that does not parse with `recipeSchema` is left
 * out too and warned about by id, so one bad document never hides the rest. An empty array means
 * there is no live Recipe. Returns the unsubscribe.
 */
export declare function watchRecipes(db: Firestore, onChange: (recipes: readonly WatchedRecipe[]) => void, onError?: (error: Error) => void): Unsubscribe;
/** `watchRecipes` with the calls injected; `index.ts` does not export it. */
export declare function watchRecipesWith(deps: WatchRecipesDeps, db: Firestore, onChange: (recipes: readonly WatchedRecipe[]) => void, onError?: (error: Error) => void): Unsubscribe;

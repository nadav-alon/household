import { collection, onSnapshot, type Firestore, type Unsubscribe } from "firebase/firestore";
import { isLive } from "../core/deleted-at.ts";
import { RECIPES_COLLECTION, isRecipeId, recipeSchema, type Recipe, type RecipeId } from "../recipes/recipe.ts";

/** A live Recipe with the id of its document. */
export type WatchedRecipe = { readonly id: RecipeId; readonly recipe: Recipe };

/** The calls `watchRecipes` makes, injectable so a test can observe them. */
export type WatchRecipesDeps = {
  readonly collection: typeof collection;
  readonly onSnapshot: typeof onSnapshot;
  readonly warn: (message: string) => void;
};

const WATCH_RECIPES_DEPS: WatchRecipesDeps = {
  collection,
  onSnapshot,
  warn: (message) => console.warn(message),
};

/**
 * Calls `onChange` with the Household's live Recipes, ordered by title, now and on every change.
 * A soft-deleted Recipe is left out. A document that does not parse with `recipeSchema` is left
 * out too and warned about by id, so one bad document never hides the rest. An empty array means
 * there is no live Recipe. Returns the unsubscribe.
 */
export function watchRecipes(
  db: Firestore,
  onChange: (recipes: readonly WatchedRecipe[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  return watchRecipesWith(WATCH_RECIPES_DEPS, db, onChange, onError);
}

/** `watchRecipes` with the calls injected; `index.ts` does not export it. */
export function watchRecipesWith(
  deps: WatchRecipesDeps,
  db: Firestore,
  onChange: (recipes: readonly WatchedRecipe[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  return deps.onSnapshot(
    deps.collection(db, RECIPES_COLLECTION),
    (snapshot) => {
      const recipes: WatchedRecipe[] = [];
      for (const document of snapshot.docs) {
        const data = document.data();
        if (!isLive(data)) continue;
        if (!isRecipeId(document.id)) {
          deps.warn(`Skipping Recipe ${JSON.stringify(document.id)}: the document id is not a valid RecipeId`);
          continue;
        }
        const parsed = recipeSchema.safeParse(data);
        if (!parsed.success) {
          const fields = parsed.error.issues.map((issue) => issue.path.join(".") || "(document)").join(", ");
          deps.warn(`Skipping Recipe ${JSON.stringify(document.id)}: it does not parse as a Recipe (${fields})`);
          continue;
        }
        recipes.push({ id: document.id, recipe: parsed.data });
      }
      recipes.sort((a, b) => a.recipe.title.localeCompare(b.recipe.title));
      onChange(recipes);
    },
    onError,
  );
}

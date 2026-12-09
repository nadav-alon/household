import { RECIPES_COLLECTION, liveRecipeData, recipeSchema } from "../recipes/recipe.js";
/** The reference to a Recipe and its live data; throws for an unknown or soft-deleted Recipe. */
export async function readLiveRecipe(deps, db, id) {
    const ref = deps.doc(db, RECIPES_COLLECTION, id);
    const recipe = recipeSchema.parse(liveRecipeData(await deps.getDoc(ref), id));
    return { ref, recipe };
}

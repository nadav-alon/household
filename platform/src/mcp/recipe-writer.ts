import { addDoc, collection, deleteField, doc, runTransaction, serverTimestamp, type Firestore } from "firebase/firestore";
import { z } from "zod";
import { RECIPES_COLLECTION, liveRecipeData, recipeId, recipeIdSchema, recipeNutritionSchema, recipeObjectSchema, type RecipeId } from "../recipes/recipe.ts";

/**
 * What a caller supplies to add a Recipe: a live Recipe, so never a `deletedAt` or a Bought, and no key the
 * schema does not name (the stored Recipe schema is loose; this input is strict).
 */
export const newRecipeSchema = recipeObjectSchema.omit({ deletedAt: true, boughtIngredients: true }).strict();

export type NewRecipe = z.input<typeof newRecipeSchema>;

/**
 * Adds a live Recipe with its Ingredients and returns its id. The input is validated by the
 * Recipe zod schema before anything is sent, and throws a `ZodError` when it is refused; the write
 * is then checked by `firestore.rules` as the signed-in Member, so a non-Member's write rejects
 * with Firestore's `permission-denied`.
 */
export async function addRecipe(db: Firestore, input: NewRecipe): Promise<RecipeId> {
  const recipe = newRecipeSchema.parse(input);
  const created = await addDoc(collection(db, RECIPES_COLLECTION), recipe);
  return recipeId(created.id);
}

/**
 * Soft-deletes one live Recipe by setting its `deletedAt` to the server's time, and returns its id.
 * Nothing is hard-deleted. An unknown or already soft-deleted Recipe throws an `Error` and writes
 * nothing. The write is checked by `firestore.rules` as the signed-in Member.
 */
export async function deleteRecipe(db: Firestore, id: RecipeId): Promise<RecipeId> {
  const ref = doc(db, RECIPES_COLLECTION, id);
  await runTransaction(db, async (transaction) => {
    liveRecipeData(await transaction.get(ref), id);
    transaction.update(ref, { deletedAt: serverTimestamp() });
  });
  return id;
}

/**
 * Which Recipe's entered Nutrition changes: `nutrition` is validated as the Recipe schema validates it,
 * and left out clears it. No other top-level key is accepted; `nutrition` is loose, as in a stored Recipe.
 */
export const setRecipeNutritionSchema = z.strictObject({
  recipeId: recipeIdSchema,
  nutrition: recipeNutritionSchema.optional(),
});

export type SetRecipeNutrition = z.input<typeof setRecipeNutritionSchema>;

/**
 * Sets a live Recipe's entered Nutrition per Serving with its kind, or clears it when `nutrition` is left
 * out, keeping its other fields. The input is validated by `setRecipeNutritionSchema` and throws a
 * `ZodError` when it is refused; an unknown or soft-deleted Recipe throws an `Error` and writes nothing. The
 * write is checked by `firestore.rules` as the signed-in Member.
 */
export async function setRecipeNutrition(db: Firestore, input: SetRecipeNutrition): Promise<RecipeId> {
  const { recipeId: id, nutrition } = setRecipeNutritionSchema.parse(input);
  const ref = doc(db, RECIPES_COLLECTION, id);
  await runTransaction(db, async (transaction) => {
    liveRecipeData(await transaction.get(ref), recipeId(id));
    transaction.update(ref, { nutrition: nutrition ?? deleteField() });
  });
  return recipeId(id);
}

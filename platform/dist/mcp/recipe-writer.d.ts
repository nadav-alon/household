import { type Firestore } from "firebase/firestore";
import { z } from "zod";
import { type RecipeId } from "../recipes/recipe.ts";
/**
 * What a caller supplies to add a Recipe: a live Recipe, so never a `deletedAt` or a Bought, and no key the
 * schema does not name (the stored Recipe schema is loose; this input is strict).
 */
export declare const newRecipeSchema: z.ZodObject<{
    title: z.ZodString;
    ingredients: z.ZodArray<z.ZodObject<{
        name: z.ZodString;
        itemId: z.ZodOptional<z.ZodString & z.ZodType<import("../core/item.ts").ItemId, string, z.core.$ZodTypeInternals<import("../core/item.ts").ItemId, string>>>;
        assumed: z.ZodOptional<z.ZodLiteral<true>>;
        quantity: z.ZodOptional<z.ZodNumber>;
        unit: z.ZodOptional<z.ZodEnum<{
            cup: "cup";
            g: "g";
            kg: "kg";
            l: "l";
            ml: "ml";
            piece: "piece";
            tbsp: "tbsp";
            tsp: "tsp";
        }>>;
        prepNote: z.ZodOptional<z.ZodString>;
    }, z.core.$loose>>;
    prepSteps: z.ZodArray<z.ZodString>;
    steps: z.ZodArray<z.ZodString>;
    servings: z.ZodOptional<z.ZodNumber>;
    sourceUrl: z.ZodOptional<z.ZodString>;
    notes: z.ZodOptional<z.ZodString>;
    nutrition: z.ZodOptional<z.ZodObject<{
        perServing: z.ZodObject<{
            kcal: z.core.$ZodBranded<z.ZodNumber, "Kcal", "out">;
            proteinG: z.core.$ZodBranded<z.ZodNumber, "Grams", "out">;
            carbsG: z.core.$ZodBranded<z.ZodNumber, "Grams", "out">;
            fatG: z.core.$ZodBranded<z.ZodNumber, "Grams", "out">;
        }, z.core.$loose>;
        kind: z.ZodEnum<{
            estimate: "estimate";
            source: "source";
        }>;
    }, z.core.$loose>>;
    wanted: z.ZodOptional<z.ZodLiteral<true>>;
}, z.core.$strict>;
export type NewRecipe = z.input<typeof newRecipeSchema>;
/**
 * Adds a live Recipe with its Ingredients and returns its id. The input is validated by the
 * Recipe zod schema before anything is sent, and throws a `ZodError` when it is refused; the write
 * is then checked by `firestore.rules` as the signed-in Member, so a non-Member's write rejects
 * with Firestore's `permission-denied`.
 */
export declare function addRecipe(db: Firestore, input: NewRecipe): Promise<RecipeId>;
/**
 * Soft-deletes one live Recipe by setting its `deletedAt` to the server's time, and returns its id.
 * Nothing is hard-deleted. An unknown or already soft-deleted Recipe throws an `Error` and writes
 * nothing. The write is checked by `firestore.rules` as the signed-in Member.
 */
export declare function deleteRecipe(db: Firestore, id: RecipeId): Promise<RecipeId>;
/**
 * Which Recipe's entered Nutrition changes: `nutrition` is validated as the Recipe schema validates it,
 * and left out clears it. No other top-level key is accepted; `nutrition` is loose, as in a stored Recipe.
 */
export declare const setRecipeNutritionSchema: z.ZodObject<{
    recipeId: z.ZodString & z.ZodType<RecipeId, string, z.core.$ZodTypeInternals<RecipeId, string>>;
    nutrition: z.ZodOptional<z.ZodObject<{
        perServing: z.ZodObject<{
            kcal: z.core.$ZodBranded<z.ZodNumber, "Kcal", "out">;
            proteinG: z.core.$ZodBranded<z.ZodNumber, "Grams", "out">;
            carbsG: z.core.$ZodBranded<z.ZodNumber, "Grams", "out">;
            fatG: z.core.$ZodBranded<z.ZodNumber, "Grams", "out">;
        }, z.core.$loose>;
        kind: z.ZodEnum<{
            estimate: "estimate";
            source: "source";
        }>;
    }, z.core.$loose>>;
}, z.core.$strict>;
export type SetRecipeNutrition = z.input<typeof setRecipeNutritionSchema>;
/**
 * Sets a live Recipe's entered Nutrition per Serving with its kind, or clears it when `nutrition` is left
 * out, keeping its other fields. The input is validated by `setRecipeNutritionSchema` and throws a
 * `ZodError` when it is refused; an unknown or soft-deleted Recipe throws an `Error` and writes nothing. The
 * write is checked by `firestore.rules` as the signed-in Member.
 */
export declare function setRecipeNutrition(db: Firestore, input: SetRecipeNutrition): Promise<RecipeId>;

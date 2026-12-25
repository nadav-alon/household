import { type Firestore } from "firebase/firestore";
import { z } from "zod";
import { type FoodId } from "../nutrition/food.ts";
/**
 * What a caller supplies to add a Food: a live Food, so never a `deletedAt`, and no key the schema
 * does not name (the stored Food schema is loose; this input is strict). It has no `itemId`: a link
 * is made only by `setFoodItem`, which keeps one live Food per Item.
 */
export declare const newFoodSchema: z.ZodObject<{
    name: z.ZodString;
    place: z.ZodOptional<z.ZodString>;
    perServing: z.ZodObject<{
        kcal: z.core.$ZodBranded<z.ZodNumber, "Kcal", "out">;
        proteinG: z.core.$ZodBranded<z.ZodNumber, "Grams", "out">;
        carbsG: z.core.$ZodBranded<z.ZodNumber, "Grams", "out">;
        fatG: z.core.$ZodBranded<z.ZodNumber, "Grams", "out">;
    }, z.core.$loose>;
    servingLabel: z.ZodOptional<z.ZodString>;
    mlPerServing: z.ZodOptional<z.core.$ZodBranded<z.ZodNumber, "Milliliters", "out">>;
    gramsPerServing: z.ZodOptional<z.core.$ZodBranded<z.ZodNumber, "PositiveGrams", "out">>;
    estimated: z.ZodOptional<z.ZodLiteral<true>>;
}, z.core.$strict>;
export type NewFood = z.input<typeof newFoodSchema>;
/**
 * Adds a live Food and returns its id. The input is validated by the Food zod schema before
 * anything is sent, and throws a `ZodError` when it is refused; the write is then checked by
 * `firestore.rules` as the signed-in Member, so a non-Member's write rejects with Firestore's
 * `permission-denied`.
 */
export declare function addFood(db: Firestore, input: NewFood): Promise<FoodId>;
/**
 * Which Food changes and its new Nutrition: `perServing`, `estimated`, `mlPerServing` and
 * `gramsPerServing` are validated as `addFood` validates them, and no other key is accepted.
 */
export declare const setFoodNutritionSchema: z.ZodObject<{
    foodId: z.ZodString & z.ZodType<FoodId, string, z.core.$ZodTypeInternals<FoodId, string>>;
    perServing: z.ZodObject<{
        kcal: z.core.$ZodBranded<z.ZodNumber, "Kcal", "out">;
        proteinG: z.core.$ZodBranded<z.ZodNumber, "Grams", "out">;
        carbsG: z.core.$ZodBranded<z.ZodNumber, "Grams", "out">;
        fatG: z.core.$ZodBranded<z.ZodNumber, "Grams", "out">;
    }, z.core.$loose>;
    estimated: z.ZodOptional<z.ZodLiteral<true>>;
    mlPerServing: z.ZodUnion<[z.ZodOptional<z.core.$ZodBranded<z.ZodNumber, "Milliliters", "out">>, z.ZodNull]>;
    gramsPerServing: z.ZodOptional<z.core.$ZodBranded<z.ZodNumber, "PositiveGrams", "out">>;
}, z.core.$strict>;
export type SetFoodNutrition = z.input<typeof setFoodNutritionSchema>;
/**
 * Replaces a live Food's `perServing` Nutrition and its `estimated` flag (left out clears it: the
 * numbers are then taken from a label or source), keeping its other fields. `mlPerServing` sets a
 * drink's volume per serving; left out it keeps the Food's own, so correcting the Nutrition of a
 * drink never drops its volume; `null` clears it, turning a drink back into a non-drink.
 * `gramsPerServing` sets the mass of one serving in grams; left out it keeps the Food's own. Existing
 * Log Entries hold their own snapshot and are not touched.
 * The input is validated by `setFoodNutritionSchema` and the resulting Food by the Food schema
 * before anything is sent; a `ZodError` is thrown when either is refused (so a legacy Food that no
 * longer passes the schema cannot be fixed here), and an `Error` for an unknown or soft-deleted
 * Food. The write is then checked by `firestore.rules` as the signed-in Member.
 */
export declare function setFoodNutrition(db: Firestore, input: SetFoodNutrition): Promise<FoodId>;
/**
 * Which Food links to which Item. An `itemId` left out clears the link; no other key is
 * accepted.
 */
export declare const setFoodItemSchema: z.ZodObject<{
    foodId: z.ZodString & z.ZodType<FoodId, string, z.core.$ZodTypeInternals<FoodId, string>>;
    itemId: z.ZodOptional<z.ZodString & z.ZodType<import("../core/item.ts").ItemId, string, z.core.$ZodTypeInternals<import("../core/item.ts").ItemId, string>>>;
}, z.core.$strict>;
export type SetFoodItem = z.input<typeof setFoodItemSchema>;
/**
 * Links a live Food to the live Item it is made from, or clears the link (`itemId` left out),
 * keeping its other fields. At most one live Food links to an Item: linking to an Item another live
 * Food already links to is refused, naming that Food, and linking a Food to its own Item again is a
 * no-op. Throws a `ZodError` for refused input and an `Error` for an unknown or soft-deleted
 * Food, an id that is not a live Item, or an Item already linked. The write is then checked by
 * `firestore.rules` as the signed-in Member.
 */
export declare function setFoodItem(db: Firestore, input: SetFoodItem): Promise<FoodId>;

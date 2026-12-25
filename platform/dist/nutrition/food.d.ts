import { z } from "zod";
export declare const FOODS_COLLECTION = "foods";
declare const foodIdBrand: unique symbol;
export type FoodId = string & {
    readonly [foodIdBrand]: true;
};
export declare function isFoodId(value: string): value is FoodId;
export declare function foodId(value: string): FoodId;
export declare const foodIdSchema: z.ZodString & z.ZodType<FoodId, string, z.core.$ZodTypeInternals<FoodId, string>>;
/**
 * A dish or product the Household has saved that is not a Recipe, shared by the Household.
 * `perServing` is the Nutrition of one serving, which `servingLabel` describes ("1 plate"); `place`
 * is where it is eaten or bought. `estimated` says the numbers are an estimate, not a label or
 * source; absent means they are not. `itemId` is the Item it is made from, at most one live
 * Food per Item; a soft-deleted or missing Item leaves the Food working and the link is ignored.
 * `mlPerServing` is the volume of one serving when it is a drink, in ml; absent means it adds
 * nothing to hydration. `gramsPerServing` is the mass of one serving in grams; absent means it is
 * not known.
 */
export declare const foodSchema: z.ZodObject<{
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
    itemId: z.ZodOptional<z.ZodString & z.ZodType<import("../core/item.ts").ItemId, string, z.core.$ZodTypeInternals<import("../core/item.ts").ItemId, string>>>;
    deletedAt: z.ZodOptional<z.ZodCustom<import("../core/timestamp.ts").FirestoreTimestamp, import("../core/timestamp.ts").FirestoreTimestamp>>;
}, z.core.$loose>;
export type Food = z.infer<typeof foodSchema>;
export {};

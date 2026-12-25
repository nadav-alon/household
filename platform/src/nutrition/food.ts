import { z } from "zod";
import { deletedAtSchema, itemIdSchema } from "../core/index.ts";
import { optionalPositiveGramsSchema } from "./positive-grams.ts";
import { optionalMillilitersSchema } from "./hydration.ts";
import { nutritionSchema } from "./nutrition.ts";

export const FOODS_COLLECTION = "foods";

declare const foodIdBrand: unique symbol;

export type FoodId = string & { readonly [foodIdBrand]: true };

export function isFoodId(value: string): value is FoodId {
  return value.length > 0;
}

export function foodId(value: string): FoodId {
  if (!isFoodId(value)) {
    throw new Error(`FoodId must not be empty, got ${JSON.stringify(value)}`);
  }
  return value;
}

export const foodIdSchema = z.string().refine(isFoodId, "FoodId must not be empty");

/**
 * A dish or product the Household has saved that is not a Recipe, shared by the Household.
 * `perServing` is the Nutrition of one serving, which `servingLabel` describes ("1 plate"); `place`
 * is where it is eaten or bought. `estimated` says the numbers are an estimate, not a label or
 * source; absent means they are not. `itemId` is the Item it is made from, at most one live
 * Food per Item; a soft-deleted or missing Item leaves the Food working and the link is ignored.
 * `mlPerServing` is the volume of one serving when it is a drink, in ml; absent means it adds
 * nothing to hydration. `gramsPerServing` is the mass of one serving in grams; absent means it is
 * not known. `gramsPerTbsp` is the mass in grams of one level tablespoon (15 ml) of it; absent means it
 * is not known, and it says nothing about the Food being a Drink.
 */
export const foodSchema = z.looseObject({
  name: z.string().min(1),
  place: z.string().optional(),
  perServing: nutritionSchema,
  servingLabel: z.string().optional(),
  mlPerServing: optionalMillilitersSchema,
  gramsPerServing: optionalPositiveGramsSchema,
  gramsPerTbsp: optionalPositiveGramsSchema,
  estimated: z.literal(true).optional(),
  itemId: itemIdSchema.optional(),
  deletedAt: deletedAtSchema,
});

export type Food = z.infer<typeof foodSchema>;

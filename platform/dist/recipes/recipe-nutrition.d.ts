import type { ItemId } from "../core/index.ts";
import { type Nutrition } from "../nutrition/nutrition.ts";
import type { Food } from "../nutrition/food.ts";
import type { Ingredient, Recipe } from "./recipe.ts";
/** The Items of the Catalogue by id; a soft-deleted one carries `deletedAt`. */
export type ItemsById = ReadonlyMap<ItemId, {
    readonly deletedAt?: unknown;
}>;
/** What of a Food adds up into a Recipe's Nutrition: one Serving's Nutrition and how much a Serving weighs or holds. */
export type FoodAmounts = Pick<Food, "perServing" | "gramsPerServing" | "mlPerServing">;
/** The live Foods by the Item each is made from. */
export type FoodsByItemId = ReadonlyMap<ItemId, FoodAmounts>;
/** No Foods at all, for a Recipe whose Foods are not wanted. */
export declare const NO_FOODS: FoodsByItemId;
export type NutritionBlockerReason = "no item" | "item gone" | "no food" | "no quantity" | "no grams" | "no ml" | "unit does not convert";
/** An Ingredient that keeps the computed Nutrition from being complete, with why. */
export interface NutritionBlocker {
    readonly ingredient: Ingredient;
    readonly reason: NutritionBlockerReason;
}
export type ComputedNutrition = {
    readonly kind: "complete";
    readonly perServing: Nutrition;
} | {
    readonly kind: "blocked";
    readonly blockers: readonly NutritionBlocker[];
    readonly servingsMissing: boolean;
};
/**
 * The Recipe's Nutrition per Serving added up from its Ingredients' Items' Foods: g and kg through the
 * Food's grams per Serving, ml and l through its ml per Serving, a piece as one Serving; tsp, tbsp, cup
 * and a quantity with no unit do not convert. Assumed Ingredients are staples taken as at home and add
 * nothing. Complete only when something was added up, every Ingredient converts, and the Recipe has
 * Servings to divide by.
 */
export declare function computeNutrition(recipe: Recipe, items: ItemsById, foods: FoodsByItemId): ComputedNutrition;
/** The Nutrition a Recipe shows, and where it comes from. */
export type ShownNutrition = {
    readonly from: "source" | "computed" | "estimate";
    readonly perServing: Nutrition;
} | {
    readonly from: "none";
    readonly blockers: readonly NutritionBlocker[];
    readonly servingsMissing: boolean;
};
/** Entered `source` first, then a complete computed value, then entered `estimate`. */
export declare function shownNutrition(recipe: Recipe, items: ItemsById, foods: FoodsByItemId): ShownNutrition;

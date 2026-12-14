import { z } from "zod";
import { deletedAtSchema, itemIdSchema } from "../core/index.ts";
import { nutritionSchema } from "../nutrition/nutrition.ts";

export const RECIPES_COLLECTION = "recipes";

declare const recipeIdBrand: unique symbol;

export type RecipeId = string & { readonly [recipeIdBrand]: true };

export function isRecipeId(value: string): value is RecipeId {
  return value.length > 0;
}

export function recipeId(value: string): RecipeId {
  if (!isRecipeId(value)) {
    throw new Error(`RecipeId must not be empty, got ${JSON.stringify(value)}`);
  }
  return value;
}

export const recipeIdSchema = z.string().refine(isRecipeId, "RecipeId must not be empty");

/** Where a Recipe's entered Nutrition comes from: its `source`, or an `estimate` by hand or by an assistant. */
export const RECIPE_NUTRITION_KINDS = ["source", "estimate"] as const;

export type RecipeNutritionKind = (typeof RECIPE_NUTRITION_KINDS)[number];

/** The Nutrition of one serving of a Recipe, as entered, with the kind that says how far to trust it. */
export const recipeNutritionSchema = z.looseObject({
  perServing: nutritionSchema,
  kind: z.enum(RECIPE_NUTRITION_KINDS),
});

export type RecipeNutrition = z.infer<typeof recipeNutritionSchema>;

/** The units an Ingredient's `quantity` can be measured in. */
export const INGREDIENT_UNITS = ["g", "kg", "ml", "l", "tsp", "tbsp", "cup", "piece"] as const;

export type IngredientUnit = (typeof INGREDIENT_UNITS)[number];

/**
 * One line of a Recipe. `itemId` links it to a Core Item; `assumed` marks a staple taken as
 * already in the house, so it never names an Item. A `unit` only means something beside a
 * `quantity`. Bought: see `Recipe.boughtIngredients`.
 */
export const ingredientSchema = z
  .looseObject({
    name: z.string().min(1),
    itemId: itemIdSchema.optional(),
    assumed: z.literal(true).optional(),
    quantity: z.number().positive().optional(),
    unit: z.enum(INGREDIENT_UNITS).optional(),
    prepNote: z.string().optional(),
  })
  .refine((ingredient) => !(ingredient.assumed === true && ingredient.itemId !== undefined), {
    message: "An assumed Ingredient must not name an Item",
  })
  .refine((ingredient) => ingredient.unit === undefined || ingredient.quantity !== undefined, {
    message: "An Ingredient's unit needs a quantity",
  });

export type Ingredient = z.infer<typeof ingredientSchema>;

/** The Recipe field holding every Bought, keyed by Ingredient name. */
export const BOUGHT_FIELD = "boughtIngredients";

/** Whether an Ingredient names neither an Item nor Assumed: the only kind that can be bought. */
export function isUnlinked(ingredient: Ingredient): boolean {
  return ingredient.itemId === undefined && ingredient.assumed !== true;
}

/** Whether the Recipe is Wanted: `wanted` is `true`; absent means not Wanted. */
export function isWanted(recipe: Pick<Recipe, "wanted">): boolean {
  return recipe.wanted === true;
}

/**
 * Whether the Ingredient named `name` is bought: the Recipe is Wanted and its `boughtIngredients`
 * holds the name. It takes a name, as the recipes app's own copy does, so it does not check that the
 * Ingredient is unlinked and does not know the Recipe's other Ingredients: a caller that must refuse
 * a Bought on a name a linked or assumed Ingredient shares (home-catalogue's `unbuyableNames`) keeps
 * that filter. A `bought` flag on the Ingredient itself is ignored.
 */
export function isBought(recipe: Pick<Recipe, "wanted" | "boughtIngredients">, name: string): boolean {
  return isWanted(recipe) && recipe.boughtIngredients?.[name] === true;
}

/**
 * One document with everything embedded. `nutrition`, when present, is the entered Nutrition per
 * Serving with its kind; absent means none was entered. `wanted` says the Household wants to make it; absent
 * means not wanted. `boughtIngredients` holds the name of each Ingredient marked bought, keyed by
 * name so a reorder of `ingredients` cannot move the mark to another Ingredient and one field can
 * be written without reading the Recipe; absent or empty means none is bought. Only a Wanted Recipe
 * has any. A name matching no unlinked Ingredient is tolerated on read, since an offline tick or another app's edit can
 * store one and it must not make the Recipe unreadable; `setIngredientLink` prunes it. Never versioned and never hard-deleted, so its id stays stable
 * for anything that points at it. `recipeObjectSchema` is its shape without the cross-field checks,
 * for deriving a schema with `.omit` or `.shape`, which a refined schema does not allow.
 */
export const recipeObjectSchema = z.looseObject({
  title: z.string().min(1),
  ingredients: z.array(ingredientSchema),
  prepSteps: z.array(z.string().min(1)),
  steps: z.array(z.string().min(1)),
  servings: z.number().int().positive().optional(),
  sourceUrl: z.string().optional(),
  notes: z.string().optional(),
  nutrition: recipeNutritionSchema.optional(),
  wanted: z.literal(true).optional(),
  [BOUGHT_FIELD]: z.record(z.string().min(1), z.literal(true)).optional(),
  deletedAt: deletedAtSchema,
});

export const recipeSchema = recipeObjectSchema.superRefine((recipe, context) => {
  if (Object.keys(recipe.boughtIngredients ?? {}).length > 0 && !isWanted(recipe)) {
    context.addIssue({ code: "custom", message: "Nothing is bought on a Recipe that is not Wanted" });
  }
});

export type Recipe = z.infer<typeof recipeSchema>;

/** A Recipe snapshot's data when it is live; throws an `Error` for an unknown or soft-deleted Recipe. */
export function liveRecipeData(snapshot: { data(): unknown }, id: RecipeId): unknown {
  const data = snapshot.data() as { deletedAt?: unknown } | undefined;
  if (data === undefined || data.deletedAt !== undefined) {
    throw new Error(`No live Recipe ${JSON.stringify(id)}`);
  }
  return data;
}

/** The Recipe's Ingredient at `position`; throws an `Error` for a position that is not one. */
export function ingredientAt(recipe: Recipe, id: RecipeId, position: number): Ingredient {
  const ingredient = recipe.ingredients[position];
  if (ingredient === undefined) {
    throw new Error(`Recipe ${JSON.stringify(id)} has no Ingredient ${position}`);
  }
  return ingredient;
}

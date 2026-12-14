import { test } from "node:test";
import assert from "node:assert/strict";
import { recipes } from "../index.ts";
import { itemId } from "../core/index.ts";
import {
  RECIPES_COLLECTION,
  isRecipeId,
  isBought,
  isUnlinked,
  isWanted,
  recipeId,
  recipeIdSchema,
  recipeSchema,
  type RecipeId,
} from "./recipe.ts";

const valid = {
  title: "Pancakes",
  ingredients: [{ name: "Flour", itemId: "flour", quantity: 200, unit: "g", prepNote: "sifted" }],
  prepSteps: ["Sift the flour"],
  steps: ["Mix", "Fry"],
  servings: 4,
  sourceUrl: "https://example.com/pancakes",
  notes: "Good",
};

const withIngredient = (ingredient: Record<string, unknown>) => ({
  ...valid,
  ingredients: [ingredient],
});

test("names its collection recipes", () => {
  assert.equal(RECIPES_COLLECTION, "recipes");
});

test("accepts a full Recipe", () => {
  assert.equal(recipeSchema.parse(valid).title, "Pancakes");
});

test("accepts a minimal Recipe with empty lists", () => {
  assert.ok(recipeSchema.safeParse({ title: "Toast", ingredients: [], prepSteps: [], steps: [] }).success);
});

test("tolerates an unknown field", () => {
  assert.ok(recipeSchema.safeParse({ ...valid, extra: 1 }).success);
});

test("rejects an empty title", () => {
  assert.ok(!recipeSchema.safeParse({ ...valid, title: "" }).success);
});

test("rejects an empty Ingredient name", () => {
  assert.ok(!recipeSchema.safeParse(withIngredient({ name: "" })).success);
});

test("rejects assumed together with itemId", () => {
  assert.ok(!recipeSchema.safeParse(withIngredient({ name: "Salt", assumed: true, itemId: "salt" })).success);
});

test("accepts assumed without itemId", () => {
  assert.ok(recipeSchema.safeParse(withIngredient({ name: "Salt", assumed: true })).success);
});

test("rejects assumed: false", () => {
  assert.ok(!recipeSchema.safeParse(withIngredient({ name: "Salt", assumed: false })).success);
});

test("rejects a unit without a quantity", () => {
  assert.ok(!recipeSchema.safeParse(withIngredient({ name: "Flour", unit: "g" })).success);
});

test("accepts a quantity without a unit", () => {
  assert.ok(recipeSchema.safeParse(withIngredient({ name: "Egg", quantity: 2 })).success);
});

test("rejects an unknown unit", () => {
  assert.ok(!recipeSchema.safeParse(withIngredient({ name: "Flour", quantity: 1, unit: "pinch" })).success);
});

test("rejects a non-positive quantity", () => {
  assert.ok(!recipeSchema.safeParse(withIngredient({ name: "Flour", quantity: 0 })).success);
});

test("rejects an empty step", () => {
  assert.ok(!recipeSchema.safeParse({ ...valid, steps: [""] }).success);
  assert.ok(!recipeSchema.safeParse({ ...valid, prepSteps: [""] }).success);
});

test("rejects a non-positive or fractional servings", () => {
  assert.ok(!recipeSchema.safeParse({ ...valid, servings: 0 }).success);
  assert.ok(!recipeSchema.safeParse({ ...valid, servings: 1.5 }).success);
});

test("isRecipeId accepts a non-empty string", () => {
  assert.equal(isRecipeId("pancakes"), true);
});

test("isRecipeId rejects an empty string", () => {
  assert.equal(isRecipeId(""), false);
});

test("recipeId narrows a valid value", () => {
  assert.equal(recipeId("pancakes"), "pancakes");
});

test("recipeId throws on an empty value, naming the value", () => {
  assert.throws(() => recipeId(""), /got ""/);
});

test("recipeIdSchema accepts a non-empty string", () => {
  const parsed: RecipeId = recipeIdSchema.parse("pancakes");
  assert.equal(parsed, "pancakes");
});

test("recipeIdSchema rejects an empty string", () => {
  assert.throws(() => recipeIdSchema.parse(""));
});

test("RecipeId's guard, constructor and schema are reachable through recipes", () => {
  const id: recipes.RecipeId = recipeId("pancakes");
  assert.equal(id, "pancakes");
  assert.equal(recipes.isRecipeId, isRecipeId);
  assert.equal(recipes.recipeId, recipeId);
  assert.equal(recipes.recipeIdSchema, recipeIdSchema);
});

test("accepts wanted: true on a Recipe, and absent means not wanted", () => {
  assert.equal(recipeSchema.parse({ ...valid, wanted: true }).wanted, true);
  assert.equal(recipeSchema.parse(valid).wanted, undefined);
});

test("rejects wanted: false on a Recipe", () => {
  assert.ok(!recipeSchema.safeParse({ ...valid, wanted: false }).success);
});

const wantedWith = (boughtIngredients: unknown, ingredients: Record<string, unknown>[]) => ({
  ...valid,
  ingredients,
  wanted: true,
  boughtIngredients,
});

test("accepts an Unlinked Ingredient's name in boughtIngredients on a Wanted Recipe", () => {
  assert.ok(recipeSchema.safeParse(wantedWith({ Flour: true }, [{ name: "Flour" }])).success);
});

test("boughtIngredients names the Ingredient, so reordering the Ingredients keeps the mark", () => {
  const bought = { Flour: true };
  assert.ok(recipeSchema.safeParse(wantedWith(bought, [{ name: "Milk" }, { name: "Flour" }])).success);
  assert.ok(recipeSchema.safeParse(wantedWith(bought, [{ name: "Flour" }, { name: "Milk" }])).success);
});

test("rejects boughtIngredients on a Recipe that is not Wanted", () => {
  const notWanted = { ...valid, ingredients: [{ name: "Flour" }], boughtIngredients: { Flour: true } };
  assert.ok(!recipeSchema.safeParse(notWanted).success);
});

test("tolerates a bought name of a Linked or Assumed Ingredient, or of none, so the Recipe stays readable", () => {
  assert.ok(recipeSchema.safeParse(wantedWith({ Flour: true }, [{ name: "Flour", itemId: "flour" }])).success);
  assert.ok(recipeSchema.safeParse(wantedWith({ Salt: true }, [{ name: "Salt", assumed: true }])).success);
  assert.ok(recipeSchema.safeParse(wantedWith({ Ghost: true }, [{ name: "Flour" }])).success);
});

test("rejects a boughtIngredients value that is not true", () => {
  assert.ok(!recipeSchema.safeParse(wantedWith({ Flour: false }, [{ name: "Flour" }])).success);
});

test("isUnlinked is true for an Ingredient naming no Item and not assumed", () => {
  assert.equal(isUnlinked({ name: "Flour" }), true);
});

test("isUnlinked is false for an Ingredient naming an Item", () => {
  assert.equal(isUnlinked({ name: "Flour", itemId: itemId("flour") }), false);
});

test("isUnlinked is false for an assumed Ingredient", () => {
  assert.equal(isUnlinked({ name: "Salt", assumed: true }), false);
});

test("isWanted is true for a Wanted Recipe", () => {
  assert.equal(isWanted({ wanted: true }), true);
});

test("isWanted is false when wanted is absent", () => {
  assert.equal(isWanted({}), false);
});

test("isBought is true for a name in a Wanted Recipe's boughtIngredients", () => {
  assert.equal(isBought({ wanted: true, boughtIngredients: { Flour: true } }, "Flour"), true);
});

test("isBought is false when the name is not in boughtIngredients or it is absent", () => {
  assert.equal(isBought({ wanted: true, boughtIngredients: { Sugar: true } }, "Flour"), false);
  assert.equal(isBought({ wanted: true }, "Flour"), false);
});

test("isBought is false on a Recipe that is not Wanted", () => {
  assert.equal(isBought({ boughtIngredients: { Flour: true } }, "Flour"), false);
});

test("isBought goes by name alone: a name shared with a linked or assumed Ingredient is still bought", () => {
  // home-catalogue keeps its own unbuyableNames filter for this case.
  const recipe = { wanted: true as const, boughtIngredients: { Flour: true as const } };
  assert.equal(isBought(recipe, "Flour"), true);
});

const perServing = { kcal: 320, proteinG: 9, carbsG: 41, fatG: 13 };

test("accepts a Recipe with no entered Nutrition", () => {
  assert.equal(recipeSchema.parse(valid).nutrition, undefined);
});

for (const kind of ["source", "estimate"]) {
  test(`accepts entered Nutrition of kind ${kind}`, () => {
    assert.deepEqual(recipeSchema.parse({ ...valid, nutrition: { perServing, kind } }).nutrition, { perServing, kind });
  });
}

test("rejects entered Nutrition without a kind, with an unknown kind, or without per-serving numbers", () => {
  assert.ok(!recipeSchema.safeParse({ ...valid, nutrition: { perServing } }).success);
  assert.ok(!recipeSchema.safeParse({ ...valid, nutrition: { perServing, kind: "guess" } }).success);
  assert.ok(!recipeSchema.safeParse({ ...valid, nutrition: { kind: "source" } }).success);
  assert.ok(!recipeSchema.safeParse({ ...valid, nutrition: { perServing: { ...perServing, kcal: -1 }, kind: "source" } }).success);
});

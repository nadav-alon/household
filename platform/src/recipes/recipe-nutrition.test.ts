import { test } from "node:test";
import assert from "node:assert/strict";
import type { ItemId } from "../core/index.ts";
import { grams, kcal } from "../nutrition/nutrition.ts";
import { positiveGrams } from "../nutrition/positive-grams.ts";
import { milliliters } from "../nutrition/hydration.ts";
import type { Recipe } from "./recipe.ts";
import { computeNutrition, shownNutrition, type FoodsByItemId, type ItemsById } from "./recipe-nutrition.ts";

const id = (value: string) => value as ItemId;
const per = (amount: number) => ({ kcal: kcal(amount), proteinG: grams(10), carbsG: grams(20), fatG: grams(5) });

const items: ItemsById = new Map([
  [id("flour"), {}],
  [id("milk"), {}],
  [id("nofood"), {}],
  [id("gone"), { deletedAt: { seconds: 0, nanoseconds: 0 } }],
]);
const foods: FoodsByItemId = new Map([
  [id("flour"), { perServing: per(100), gramsPerServing: positiveGrams(50) }],
  [id("milk"), { perServing: per(60), mlPerServing: milliliters(200) }],
]);

function recipe(fields: Partial<Recipe>): Recipe {
  return { title: "R", ingredients: [], prepSteps: [], steps: [], servings: 2, ...fields };
}

test("computeNutrition adds g, ml and piece Ingredients and divides by Servings", () => {
  const result = computeNutrition(
    recipe({
      ingredients: [
        { name: "flour", itemId: id("flour"), quantity: 100, unit: "g" },
        { name: "milk", itemId: id("milk"), quantity: 0.2, unit: "l" },
        { name: "flour", itemId: id("flour"), quantity: 1, unit: "piece" },
      ],
    }),
    items,
    foods,
  );
  // 2 + 1 + 1 servings of 100/60/100 kcal -> (200 + 60 + 100) / 2
  assert.deepEqual(result, { kind: "complete", perServing: { kcal: 180, proteinG: 20, carbsG: 40, fatG: 10 } });
});

test("computeNutrition converts tbsp through the Food's grams per tablespoon, and tsp as a third of it", () => {
  const spooned: FoodsByItemId = new Map([[id("flour"), { perServing: per(100), gramsPerServing: positiveGrams(50), gramsPerTbsp: positiveGrams(15) }]]);
  const result = computeNutrition(
    recipe({
      servings: 1,
      ingredients: [
        { name: "flour", itemId: id("flour"), quantity: 10, unit: "tbsp" },
        { name: "flour", itemId: id("flour"), quantity: 30, unit: "tsp" },
      ],
    }),
    items,
    spooned,
  );
  // 150 g + 150 g -> 6 Servings of 100 kcal
  assert.deepEqual(result, { kind: "complete", perServing: { kcal: 600, proteinG: 60, carbsG: 120, fatG: 30 } });
});

test("computeNutrition blocks a spoon on the grams per tablespoon, then on the grams per Serving", () => {
  const reasons = (food: { gramsPerServing?: ReturnType<typeof positiveGrams>; gramsPerTbsp?: ReturnType<typeof positiveGrams> }) => {
    const result = computeNutrition(
      recipe({ ingredients: [{ name: "f", itemId: id("flour"), quantity: 1, unit: "tbsp" }, { name: "f", itemId: id("flour"), quantity: 1, unit: "tsp" }] }),
      items,
      new Map([[id("flour"), { perServing: per(100), ...food }]]),
    );
    return result.kind === "blocked" ? result.blockers.map((b) => b.reason) : [];
  };
  assert.deepEqual(reasons({ gramsPerServing: positiveGrams(50) }), ["no grams per tbsp", "no grams per tbsp"]);
  assert.deepEqual(reasons({ gramsPerTbsp: positiveGrams(15) }), ["no grams", "no grams"]);
});

test("computeNutrition converts ml and l at 15 ml to a tablespoon when the Food has no ml per Serving", () => {
  const oil = { perServing: per(100), gramsPerServing: positiveGrams(14), gramsPerTbsp: positiveGrams(14) };
  const poured = recipe({
    servings: 1,
    ingredients: [
      { name: "oil", itemId: id("flour"), quantity: 30, unit: "ml" },
      { name: "oil", itemId: id("flour"), quantity: 0.045, unit: "l" },
    ],
  });
  const kcalFrom = (food: Parameters<typeof computeNutrition>[2]) => {
    const result = computeNutrition(poured, items, food);
    return result.kind === "complete" ? result.perServing.kcal : result;
  };
  // 2 + 3 tablespoons, each one Serving
  assert.equal(kcalFrom(new Map([[id("flour"), oil]])), 500);
  // the Food's own volume wins: 75 ml of 25 ml Servings
  assert.equal(kcalFrom(new Map([[id("flour"), { ...oil, mlPerServing: milliliters(25) }]])), 300);
});

test("computeNutrition names each blocking Ingredient and why", () => {
  const result = computeNutrition(
    recipe({
      ingredients: [
        { name: "a", quantity: 1, unit: "g" },
        { name: "b", itemId: id("nofood"), quantity: 1, unit: "g" },
        { name: "c", itemId: id("milk"), quantity: 5, unit: "g" },
        { name: "d", itemId: id("flour"), quantity: 5, unit: "ml" },
        { name: "e", itemId: id("flour"), quantity: 1, unit: "cup" },
        { name: "f", itemId: id("flour") },
        { name: "ok", itemId: id("flour"), quantity: 50, unit: "g" },
      ],
    }),
    items,
    foods,
  );
  assert.equal(result.kind, "blocked");
  if (result.kind === "blocked") {
    assert.deepEqual(
      result.blockers.map((b) => [b.ingredient.name, b.reason]),
      [
        ["a", "no item"],
        ["b", "no food"],
        ["c", "no grams"],
        ["d", "no grams per tbsp"],
        ["e", "unit does not convert"],
        ["f", "no quantity"],
      ],
    );
  }
});

test("computeNutrition names a soft-deleted linked Item as gone, not as unlinked", () => {
  const result = computeNutrition(recipe({ ingredients: [{ name: "g", itemId: id("gone"), quantity: 1, unit: "g" }] }), items, foods);
  assert.equal(result.kind, "blocked");
  if (result.kind === "blocked") assert.deepEqual(result.blockers.map((b) => b.reason), ["item gone"]);
});

test("computeNutrition skips assumed Ingredients", () => {
  const result = computeNutrition(
    recipe({ ingredients: [{ name: "water", assumed: true }, { name: "flour", itemId: id("flour"), quantity: 100, unit: "g" }] }),
    items,
    foods,
  );
  assert.equal(result.kind === "complete" && result.perServing.kcal, 100);
});

test("computeNutrition is not computable with no Ingredients, or only assumed ones", () => {
  assert.deepEqual(computeNutrition(recipe({}), items, foods), { kind: "blocked", blockers: [], servingsMissing: false });
  assert.equal(computeNutrition(recipe({ ingredients: [{ name: "water", assumed: true }] }), items, foods).kind, "blocked");
});

test("computeNutrition is blocked on Servings alone when every Ingredient converts", () => {
  const result = computeNutrition(
    recipe({ servings: undefined, ingredients: [{ name: "flour", itemId: id("flour"), quantity: 100, unit: "g" }] }),
    items,
    foods,
  );
  assert.deepEqual(result, { kind: "blocked", blockers: [], servingsMissing: true });
});

const complete = recipe({ ingredients: [{ name: "flour", itemId: id("flour"), quantity: 100, unit: "g" }] });
const blocked = recipe({ ingredients: [{ name: "a" }] });

test("shownNutrition prefers a source over computed, computed over an estimate", () => {
  assert.equal(shownNutrition({ ...complete, nutrition: { perServing: per(1), kind: "source" } }, items, foods).from, "source");
  assert.equal(shownNutrition({ ...complete, nutrition: { perServing: per(1), kind: "estimate" } }, items, foods).from, "computed");
  assert.equal(shownNutrition({ ...blocked, nutrition: { perServing: per(1), kind: "estimate" } }, items, foods).from, "estimate");
});

test("shownNutrition lets an entered estimate win over a Recipe with no Ingredients, which shows no zero", () => {
  assert.equal(shownNutrition(recipe({ nutrition: { perServing: per(7), kind: "estimate" } }), items, foods).from, "estimate");
  assert.equal(shownNutrition(recipe({}), items, foods).from, "none");
});

test("shownNutrition shows none, with blockers, when nothing is entered or complete", () => {
  const shown = shownNutrition(blocked, items, foods);
  assert.equal(shown.from, "none");
  if (shown.from === "none") assert.deepEqual(shown.blockers.map((b) => b.reason), ["no item"]);
});

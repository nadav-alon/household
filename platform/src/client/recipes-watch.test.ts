import assert from "node:assert/strict";
import { test } from "node:test";
import type { Firestore, QuerySnapshot } from "firebase/firestore";
import { watchRecipesWith, type WatchedRecipe, type WatchRecipesDeps } from "./recipes-watch.ts";

function setup(docs: Record<string, unknown>) {
  const warnings: string[] = [];
  const results: (readonly WatchedRecipe[])[] = [];
  const deps = {
    collection: (_db: unknown, path: string) => ({ path }),
    onSnapshot: (_ref: unknown, next: (s: QuerySnapshot) => void) => {
      next({
        docs: Object.entries(docs).map(([id, data]) => ({ id, data: () => data })),
      } as unknown as QuerySnapshot);
      return () => {};
    },
    warn: (message: string) => warnings.push(message),
  } as unknown as WatchRecipesDeps;
  watchRecipesWith(deps, {} as Firestore, (recipes) => results.push(recipes));
  return { warnings, results };
}

const recipe = (title: string, extra: object = {}) => ({
  title,
  ingredients: [],
  prepSteps: [],
  steps: [],
  ...extra,
});

test("a malformed document is left out and warned about by id; valid Recipes arrive", () => {
  const { warnings, results } = setup({ good: recipe("Pancakes"), bad: { title: "" } });
  assert.deepEqual(results[0]?.map((r) => r.id), ["good"]);
  assert.equal(warnings.length, 1);
  assert.match(warnings[0] ?? "", /"bad"/);
});

test("soft-deleted Recipes are excluded", () => {
  const { results, warnings } = setup({
    gone: recipe("Old", { deletedAt: { seconds: 1, nanoseconds: 0 } }),
    here: recipe("New"),
  });
  assert.deepEqual(results[0]?.map((r) => r.id), ["here"]);
  assert.deepEqual(warnings, []);
});

test("results are ordered by title", () => {
  const { results } = setup({ a: recipe("Waffles"), b: recipe("Apple pie"), c: recipe("Muffins") });
  assert.deepEqual(results[0]?.map((r) => r.recipe.title), ["Apple pie", "Muffins", "Waffles"]);
});

test("the warning for a schema failure names the failing fields", () => {
  const { warnings } = setup({ bad: { title: "" } });
  assert.match(warnings[0] ?? "", /does not parse as a Recipe \(.*title/);
});

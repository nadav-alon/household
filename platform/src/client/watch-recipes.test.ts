import assert from "node:assert/strict";
import { test } from "node:test";
import type { Firestore, QuerySnapshot } from "firebase/firestore";
import { watchRecipesWith, type WatchedRecipe, type WatchRecipesDeps } from "./watch-recipes.ts";

function setup(docs: Record<string, unknown>) {
  const warnings: string[] = [];
  const results: (readonly WatchedRecipe[])[] = [];
  const paths: string[] = [];
  const errorHandlers: unknown[] = [];
  const deps: WatchRecipesDeps = {
    collection: ((_db: unknown, path: string) => {
      paths.push(path);
      return { path };
    }) as unknown as WatchRecipesDeps["collection"],
    onSnapshot: ((_ref: unknown, next: (s: QuerySnapshot) => void, onError: unknown) => {
      errorHandlers.push(onError);
      next({
        docs: Object.entries(docs).map(([id, data]) => ({ id, data: () => data })),
      } as unknown as QuerySnapshot);
      return () => {};
    }) as unknown as WatchRecipesDeps["onSnapshot"],
    warn: (message: string) => warnings.push(message),
  };
  const onError = (_error: Error) => {};
  watchRecipesWith(deps, {} as Firestore, (recipes) => results.push(recipes), onError);
  return { warnings, results, paths, errorHandlers, onError };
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

test("it watches the recipes collection and passes onError to the listener", () => {
  const { paths, errorHandlers, onError } = setup({});
  assert.deepEqual(paths, ["recipes"]);
  assert.deepEqual(errorHandlers, [onError]);
});

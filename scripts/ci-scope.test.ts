import assert from "node:assert/strict";
import { test } from "node:test";
import { jobsFor } from "./ci-scope.ts";

const run = (...paths: string[]) => [...jobsFor(paths)].sort();

test("a change under one app runs that app alone", () => {
  assert.deepEqual(run("apps/recipes/src/a.ts", "apps/recipes/README.md"), ["recipes"]);
});

test("a change to ui runs ui and every app", () => {
  assert.deepEqual(run("ui/src/x.tsx"), ["catalogue", "nutrition", "recipes", "ui"]);
});

test("a change to platform runs platform and every app, not ui", () => {
  assert.deepEqual(run("platform/firestore.rules"), ["catalogue", "nutrition", "platform", "recipes"]);
});

test("a change outside every workspace runs everything", () => {
  for (const path of ["package-lock.json", "scripts/pages.ts", ".github/workflows/ci.yml"]) {
    assert.deepEqual(run("apps/recipes/a.ts", path), ["catalogue", "nutrition", "pages", "platform", "recipes", "ui"]);
  }
});

test("a rename across workspaces runs both, given both paths", () => {
  assert.deepEqual(run("apps/recipes/x.ts", "apps/nutrition/x.ts"), ["nutrition", "recipes"]);
  assert.deepEqual(run("platform/x.ts", "apps/recipes/x.ts"), ["catalogue", "nutrition", "platform", "recipes"]);
});

test("no changed paths runs nothing", () => {
  assert.deepEqual(run(), []);
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { positiveGrams, isPositiveGrams } from "./positive-grams.ts";

test("PositiveGrams are finite and above zero", () => {
  assert.ok(isPositiveGrams(250));
  for (const value of [0, -1, Infinity, NaN]) assert.ok(!isPositiveGrams(value), String(value));
  assert.equal(positiveGrams(120), 120);
  assert.throws(() => positiveGrams(0), /Not PositiveGrams: 0/);
});

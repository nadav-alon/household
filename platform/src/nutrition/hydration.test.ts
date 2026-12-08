import { test } from "node:test";
import assert from "node:assert/strict";
import { isMilliliters, milliliters } from "./hydration.ts";

test("Milliliters are finite and above zero", () => {
  assert.ok(isMilliliters(250));
  for (const value of [0, -1, Infinity, NaN]) assert.ok(!isMilliliters(value), String(value));
  assert.equal(milliliters(946), 946);
  assert.throws(() => milliliters(0), /Not Milliliters: 0/);
});

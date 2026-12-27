import { test } from "node:test";
import assert from "node:assert/strict";
import { sameName } from "./same-name.ts";

test("sameName ignores case and surrounding spaces", () => {
  assert.ok(sameName("  Basmati RICE ", "basmati rice"));
  assert.ok(sameName("ÉPICE", "épice"));
});

test("sameName tells apart names that differ inside", () => {
  assert.ok(!sameName("Basmati  Rice", "Basmati Rice"));
});

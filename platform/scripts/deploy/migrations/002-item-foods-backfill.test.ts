import assert from "node:assert/strict";
import { test } from "node:test";
import { Timestamp } from "firebase-admin/firestore";
import { planItemFoods } from "./002-item-foods-backfill.ts";

test("a live Food linked to an unclaimed Item gets a claim; unlinked and soft-deleted Foods get none", () => {
  const { claims, contested } = planItemFoods(
    [
      { id: "a", data: { itemId: "milk" } },
      { id: "b", data: {} },
      { id: "c", data: { itemId: "bread", deletedAt: Timestamp.now() } },
      { id: "d", data: { itemId: "" } },
    ],
    new Set(),
  );
  assert.deepEqual(Array.from(claims), [["milk", "a"]]);
  assert.equal(contested.size, 0);
});

test("an existing claim is never overwritten", () => {
  const { claims } = planItemFoods([{ id: "a", data: { itemId: "milk" } }], new Set(["milk"]));
  assert.equal(claims.size, 0);
});

test("an Item with several live Foods is reported and left unclaimed; a soft-deleted one does not count", () => {
  const { claims, contested } = planItemFoods(
    [
      { id: "a", data: { itemId: "milk" } },
      { id: "b", data: { itemId: "milk" } },
      { id: "c", data: { itemId: "bread" } },
      { id: "d", data: { itemId: "bread", deletedAt: Timestamp.now() } },
    ],
    new Set(),
  );
  assert.deepEqual(Array.from(contested), [["milk", ["a", "b"]]]);
  assert.deepEqual(Array.from(claims), [["bread", "c"]]);
});

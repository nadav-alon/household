import assert from "node:assert/strict";
import { test } from "node:test";
import { Timestamp, type Firestore } from "firebase-admin/firestore";
import { itemId } from "../../../src/core/item.ts";
import { foodId } from "../../../src/nutrition/food.ts";
import { itemFoodsBackfill, planItemFoods } from "./002-item-foods-backfill.ts";

test("a live Food linked to an unclaimed Item gets a claim; unlinked and soft-deleted Foods get none", () => {
  const { claims, contested } = planItemFoods(
    [
      { id: foodId("a"), data: { itemId: "milk" } },
      { id: foodId("b"), data: {} },
      { id: foodId("c"), data: { itemId: "bread", deletedAt: Timestamp.now() } },
      { id: foodId("d"), data: { itemId: "" } },
    ],
    new Map(),
  );
  assert.deepEqual(Array.from(claims), [["milk", "a"]]);
  assert.equal(contested.size, 0);
});

test("a claim already naming the Food is left alone", () => {
  const { claims } = planItemFoods([{ id: foodId("a"), data: { itemId: "milk" } }], new Map([[itemId("milk"), "a"]]));
  assert.equal(claims.size, 0);
});

test("a stale claim naming another Food is overwritten when exactly one live Food links the Item", () => {
  const { claims, contested } = planItemFoods(
    [
      { id: foodId("old"), data: { itemId: "milk", deletedAt: Timestamp.now() } },
      { id: foodId("a"), data: { itemId: "milk" } },
    ],
    new Map([[itemId("milk"), "old"]]),
  );
  assert.deepEqual(Array.from(claims), [["milk", "a"]]);
  assert.equal(contested.size, 0);
});

test("an Item with several live Foods is reported and left unclaimed; a soft-deleted one does not count", () => {
  const { claims, contested } = planItemFoods(
    [
      { id: foodId("a"), data: { itemId: "milk" } },
      { id: foodId("b"), data: { itemId: "milk" } },
      { id: foodId("c"), data: { itemId: "bread" } },
      { id: foodId("d"), data: { itemId: "bread", deletedAt: Timestamp.now() } },
    ],
    new Map(),
  );
  assert.deepEqual(Array.from(contested), [["milk", ["a", "b"]]]);
  assert.deepEqual(Array.from(claims), [["bread", "c"]]);
});

type Docs = Record<string, Record<string, Record<string, unknown>>>;

/** Just enough of Firestore for the migration: collection reads and batched sets. */
function fakeDb(docs: Docs): { db: Firestore; batchSizes: number[] } {
  const batchSizes: number[] = [];
  const db = {
    collection: (name: string) => ({
      get: async () => ({ docs: Object.entries(docs[name] ?? {}).map(([id, data]) => ({ id, data: () => data })) }),
      doc: (id: string) => ({ collection: name, id }),
    }),
    batch: () => {
      const writes: { ref: { collection: string; id: string }; data: Record<string, unknown> }[] = [];
      return {
        set: (ref: { collection: string; id: string }, data: Record<string, unknown>) => void writes.push({ ref, data }),
        commit: async () => {
          batchSizes.push(writes.length);
          for (const { ref, data } of writes) (docs[ref.collection] ??= {})[ref.id] = data;
        },
      };
    },
  } as unknown as Firestore;
  return { db, batchSizes };
}

test("run writes claims in batches of at most 500 and is idempotent on a rerun", async () => {
  const foods: Docs[string] = {};
  for (let n = 0; n < 1001; n++) foods[`f${n}`] = { itemId: `i${n}` };
  const docs: Docs = { foods };
  const { db, batchSizes } = fakeDb(docs);
  await itemFoodsBackfill.run(db);
  assert.deepEqual(batchSizes, [500, 500, 1]);
  assert.deepEqual(docs.itemFoods?.i1000, { foodId: "f1000" });
  await itemFoodsBackfill.run(db);
  assert.deepEqual(batchSizes, [500, 500, 1]);
});

test("run fixes a stale claim, and throws naming contested Items after writing the rest", async () => {
  const docs: Docs = {
    foods: {
      a: { itemId: "milk" },
      old: { itemId: "milk", deletedAt: Timestamp.now() },
      b: { itemId: "bread" },
      c: { itemId: "bread" },
      d: { itemId: "rice" },
    },
    itemFoods: { milk: { foodId: "old" } },
  };
  const { db } = fakeDb(docs);
  await assert.rejects(async () => itemFoodsBackfill.run(db), /"bread": b, c/);
  assert.deepEqual(docs.itemFoods, { milk: { foodId: "a" }, rice: { foodId: "d" } });
});

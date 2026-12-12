import { test } from "node:test";
import assert from "node:assert/strict";
import type { Firestore } from "firebase/firestore";
import { joinItems, watchItemsWith, type WatchItemsDeps } from "./watch-items.ts";

const item: Record<string, unknown> = { name: "Milk", state: "enough" };
const catalogue: Record<string, unknown> = { categoryId: "dairy", necessity: "essential" };
const stamp = { seconds: 1, nanoseconds: 0 };

test("a malformed Item is left out with a warning naming its id; valid Items arrive", () => {
  const warnings: string[] = [];
  const result = joinItems(
    new Map<string, Record<string, unknown>>([["milk", item], ["bad", { name: "", state: "enough" }]]),
    new Map<string, Record<string, unknown>>([["milk", catalogue], ["bad", catalogue]]),
    { warn: (m) => warnings.push(m) },
  );
  assert.deepEqual(result.map((w) => w.id), ["milk"]);
  assert.equal(warnings.length, 1);
  assert.match(warnings[0]!, /"bad"/);
});

test("a malformed CatalogueItem leaves the Item out with a warning; a missing one arrives as null", () => {
  const warnings: string[] = [];
  const result = joinItems(
    new Map<string, Record<string, unknown>>([["milk", item], ["a", item], ["b", item]]),
    new Map<string, Record<string, unknown>>([["milk", catalogue], ["a", { necessity: "nope" }]]),
    { warn: (m) => warnings.push(m) },
  );
  assert.deepEqual(result.map((w) => [w.id, w.catalogueItem === null]), [["milk", false], ["b", true]]);
  assert.equal(warnings.length, 1);
  assert.match(warnings[0]!, /"a"/);
});

test("a malformed deletedAt warns instead of passing for a deletion", () => {
  const warnings: string[] = [];
  const result = joinItems(
    new Map<string, Record<string, unknown>>([["x", { ...item, deletedAt: null }]]),
    new Map<string, Record<string, unknown>>([["x", catalogue]]),
    { warn: (m) => warnings.push(m) },
  );
  assert.deepEqual(result, []);
  assert.match(warnings.join("\n"), /"x"/);
});

test("soft-deleted Items are excluded unless asked for", () => {
  const items = new Map<string, Record<string, unknown>>([["milk", item], ["gone", { ...item, deletedAt: stamp }], ["half", item]]);
  const cats = new Map<string, Record<string, unknown>>([["milk", catalogue], ["gone", catalogue], ["half", { ...catalogue, deletedAt: stamp }]]);
  assert.deepEqual(joinItems(items, cats).map((w) => w.id), ["milk"]);
  assert.deepEqual(joinItems(items, cats, { includeDeleted: true }).map((w) => w.id), ["milk", "gone", "half"]);
});

test("watchItems delivers once both collections answered, again on change, and unsubscribes both", () => {
  const listeners = new Map<string, (s: unknown) => void>();
  let stopped = 0;
  const deps = {
    collection: ((_db: Firestore, path: string) => ({ path })) as unknown as WatchItemsDeps["collection"],
    onSnapshot: ((ref: { path: string }, next: (s: unknown) => void) => {
      listeners.set(ref.path, next);
      return () => (stopped += 1);
    }) as unknown as WatchItemsDeps["onSnapshot"],
  };
  const snap = (id: string, data: object) => ({ docs: [{ id, data: () => data }] });
  const seen: string[][] = [];
  const stop = watchItemsWith(deps, {} as Firestore, (items) => seen.push(items.map((w) => w.id)));

  listeners.get("items")!(snap("milk", item));
  assert.deepEqual(seen, []);
  listeners.get("catalogueItems")!(snap("milk", catalogue));
  assert.deepEqual(seen, [["milk"]]);
  listeners.get("items")!({ docs: [] });
  assert.deepEqual(seen, [["milk"], []]);
  stop();
  assert.equal(stopped, 2);
});

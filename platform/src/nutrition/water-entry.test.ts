import { test } from "node:test";
import assert from "node:assert/strict";
import { WATER_ENTRIES_COLLECTION, WATER_LOGS_COLLECTION, waterEntrySchema } from "./water-entry.ts";

const drankAt = { seconds: 1_700_000_000, nanoseconds: 0 };
const valid = { drankAt, amountMl: 250 };

test("names its collections", () => {
  assert.equal(WATER_LOGS_COLLECTION, "waterLogs");
  assert.equal(WATER_ENTRIES_COLLECTION, "entries");
});

test("accepts an amount at a time, as a Date too, with optional sync state", () => {
  assert.ok(waterEntrySchema.safeParse(valid).success);
  assert.ok(waterEntrySchema.safeParse({ ...valid, drankAt: new Date() }).success);
  assert.ok(waterEntrySchema.safeParse({ ...valid, googleHealthId: "gh-1", googleHealthStale: true }).success);
});

test("rejects a missing, non-positive or non-finite amount", () => {
  assert.ok(!waterEntrySchema.safeParse({ drankAt }).success);
  for (const value of [0, -1, Infinity, "250", null]) {
    assert.ok(!waterEntrySchema.safeParse({ ...valid, amountMl: value }).success, String(value));
  }
});

test("rejects a missing drankAt, an empty googleHealthId and a stale flag without an id", () => {
  assert.ok(!waterEntrySchema.safeParse({ amountMl: 250 }).success);
  assert.ok(!waterEntrySchema.safeParse({ ...valid, googleHealthId: "" }).success);
  assert.ok(!waterEntrySchema.safeParse({ ...valid, googleHealthStale: true }).success);
  assert.ok(!waterEntrySchema.safeParse({ ...valid, googleHealthId: "gh-1", googleHealthStale: false }).success);
});

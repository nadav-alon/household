import { test } from "node:test";
import assert from "node:assert/strict";
import { Firestore, GeoPoint, Timestamp } from "firebase-admin/firestore";
import { decodeValue, encodeValue } from "./encode.ts";

const db = new Firestore({ projectId: "demo-export-test" });

function roundTrip(value: unknown): unknown {
  return decodeValue(db, JSON.parse(JSON.stringify(encodeValue(value))));
}

test("a Timestamp survives JSON with its nanoseconds", () => {
  const stamp = new Timestamp(1_700_000_000, 123_456_789);
  const back = roundTrip({ at: stamp }) as { at: Timestamp };
  assert.ok(back.at instanceof Timestamp);
  assert.ok(back.at.isEqual(stamp));
});

test("a document reference survives JSON, nested in maps and arrays", () => {
  const back = roundTrip({ links: [{ to: db.doc("items/milk") }] }) as {
    links: { to: ReturnType<Firestore["doc"]> }[];
  };
  assert.equal(back.links[0]?.to.path, "items/milk");
  assert.ok(back.links[0]?.to.isEqual(db.doc("items/milk")));
});

test("a GeoPoint survives JSON", () => {
  const back = roundTrip({ where: new GeoPoint(32.1, 34.8) }) as { where: GeoPoint };
  assert.ok(back.where.isEqual(new GeoPoint(32.1, 34.8)));
});

test("plain values pass through unchanged", () => {
  const plain = { name: "Milk", count: 2, on: true, none: null, tags: ["a", "b"], nested: { x: 1 } };
  assert.deepEqual(roundTrip(plain), plain);
});

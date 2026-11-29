import { test } from "node:test";
import assert from "node:assert/strict";
import { DocumentReference, FieldValue, Firestore, GeoPoint, Timestamp } from "firebase-admin/firestore";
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
    links: { to: DocumentReference }[];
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

test("Bytes, Vectors and non-finite numbers survive JSON", () => {
  const back = roundTrip({
    bytes: Buffer.from([0, 1, 255]),
    vector: FieldValue.vector([1, 2.5]),
    nan: NaN,
    up: Infinity,
    down: -Infinity,
  }) as Record<string, unknown>;
  assert.deepEqual([...(back.bytes as Buffer)], [0, 1, 255]);
  assert.deepEqual((back.vector as { toArray(): number[] }).toArray(), [1, 2.5]);
  assert.ok(Number.isNaN(back.nan));
  assert.equal(back.up, Infinity);
  assert.equal(back.down, -Infinity);
});

test("a stored map that carries the tag key stays a map", () => {
  const stored = { __firestore: "timestamp", seconds: 1, nanoseconds: 0 };
  assert.deepEqual(roundTrip({ m: stored }), { m: stored });
  assert.deepEqual(roundTrip({ __firestore: "reference" }), { __firestore: "reference" });
  assert.deepEqual(roundTrip({ __firestore: "map", value: { a: 1 } }), { __firestore: "map", value: { a: 1 } });
});

test("a value it doesn't know throws instead of exporting wrongly", () => {
  assert.throws(() => encodeValue({ at: new Date() }), /Can't export a Date value/);
});

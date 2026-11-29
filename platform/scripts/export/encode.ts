import { DocumentReference, FieldValue, Firestore, GeoPoint, Timestamp } from "firebase-admin/firestore";

/**
 * The JSON form of the Firestore values plain JSON can't carry: a tagged object, so
 * {@link decodeValue} can tell it from a map the Household stored itself. A stored map that
 * already has this key is wrapped as a `map` tag, so it never reads as one of the others.
 */
const TAG = "__firestore";

type Tagged = Record<string, unknown>;

interface Codec {
  readonly tag: string;
  readonly is: (value: unknown) => boolean;
  /** The tag's fields, with `value`'s own fields in JSON-safe form. */
  readonly encode: (value: never) => Tagged;
  readonly decode: (db: Firestore, record: Tagged) => unknown;
}

/** A Firestore Vector value: its class isn't exported at runtime, so it is recognised by name. */
function isVector(value: unknown): value is { toArray(): number[] } {
  return typeof value === "object" && value !== null && value.constructor.name === "VectorValue";
}

function codec<T>(c: {
  tag: string;
  is: (value: unknown) => value is T;
  encode: (value: T) => Tagged;
  decode: (db: Firestore, record: Tagged) => unknown;
}): Codec {
  return c as Codec;
}

/** One entry per kind of value that needs a tag; both {@link encodeValue} and {@link decodeValue} read this table. */
const CODECS: readonly Codec[] = [
  codec({
    tag: "timestamp",
    is: (value): value is Timestamp => value instanceof Timestamp,
    encode: (value) => ({ seconds: value.seconds, nanoseconds: value.nanoseconds }),
    decode: (_db, r) => new Timestamp(r.seconds as number, r.nanoseconds as number),
  }),
  codec({
    tag: "reference",
    is: (value): value is DocumentReference => value instanceof DocumentReference,
    encode: (value) => ({ path: value.path }),
    decode: (db, r) => db.doc(r.path as string),
  }),
  codec({
    tag: "geopoint",
    is: (value): value is GeoPoint => value instanceof GeoPoint,
    encode: (value) => ({ latitude: value.latitude, longitude: value.longitude }),
    decode: (_db, r) => new GeoPoint(r.latitude as number, r.longitude as number),
  }),
  codec({
    tag: "bytes",
    is: (value): value is Uint8Array => value instanceof Uint8Array,
    encode: (value) => ({ base64: Buffer.from(value).toString("base64") }),
    decode: (_db, r) => Buffer.from(r.base64 as string, "base64"),
  }),
  codec({
    tag: "vector",
    is: isVector,
    encode: (value) => ({ values: value.toArray().map(encodeValue) }),
    decode: (db, r) => FieldValue.vector((r.values as unknown[]).map((n) => decodeValue(db, n)) as number[]),
  }),
  codec({
    tag: "number",
    is: (value): value is number => typeof value === "number" && !Number.isFinite(value),
    encode: (value) => ({ value: Number.isNaN(value) ? "NaN" : value > 0 ? "Infinity" : "-Infinity" }),
    decode: (_db, r) => Number(r.value),
  }),
];

function isPlainObject(value: object): boolean {
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/**
 * Turns a Firestore field value into JSON-safe data. Timestamps, references, GeoPoints, Bytes,
 * Vectors and non-finite numbers are tagged; any other value this function doesn't know throws,
 * so a dump can't come back silently wrong.
 */
export function encodeValue(value: unknown): unknown {
  const known = CODECS.find((c) => c.is(value));
  if (known) return { [TAG]: known.tag, ...known.encode(value as never) };
  if (Array.isArray(value)) return value.map(encodeValue);
  if (typeof value === "object" && value !== null) {
    if (!isPlainObject(value)) {
      throw new Error(`Can't export a ${value.constructor.name} value`);
    }
    const fields = Object.fromEntries(Object.entries(value).map(([key, field]) => [key, encodeValue(field)]));
    return TAG in fields ? { [TAG]: "map", value: fields } : fields;
  }
  return value;
}

/** The inverse of {@link encodeValue}; references are rebuilt against `db`. */
export function decodeValue(db: Firestore, value: unknown): unknown {
  if (Array.isArray(value)) return value.map((item) => decodeValue(db, item));
  if (typeof value !== "object" || value === null) return value;
  const record = value as Tagged;
  const tag = record[TAG];
  if (tag === "map") return decodeFields(db, record.value as Tagged);
  const known = CODECS.find((c) => c.tag === tag);
  if (known) return known.decode(db, record);
  return decodeFields(db, record);
}

function decodeFields(db: Firestore, record: Tagged): Tagged {
  return Object.fromEntries(Object.entries(record).map(([key, field]) => [key, decodeValue(db, field)]));
}

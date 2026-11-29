import { DocumentReference, Firestore, GeoPoint, Timestamp } from "firebase-admin/firestore";

/**
 * The JSON form of the Firestore values plain JSON can't carry. Each is a one-key-tagged object so
 * {@link decodeValue} can tell it from a map the Household stored itself.
 */
const TAG = "__firestore";

/** Turns a Firestore field value into JSON-safe data: Timestamps, references and GeoPoints are tagged. */
export function encodeValue(value: unknown): unknown {
  if (value instanceof Timestamp) {
    return { [TAG]: "timestamp", seconds: value.seconds, nanoseconds: value.nanoseconds };
  }
  if (value instanceof DocumentReference) {
    return { [TAG]: "reference", path: value.path };
  }
  if (value instanceof GeoPoint) {
    return { [TAG]: "geopoint", latitude: value.latitude, longitude: value.longitude };
  }
  if (Array.isArray(value)) return value.map(encodeValue);
  if (typeof value === "object" && value !== null) {
    return Object.fromEntries(Object.entries(value).map(([key, field]) => [key, encodeValue(field)]));
  }
  return value;
}

/** The inverse of {@link encodeValue}; references are rebuilt against `db`. */
export function decodeValue(db: Firestore, value: unknown): unknown {
  if (Array.isArray(value)) return value.map((item) => decodeValue(db, item));
  if (typeof value !== "object" || value === null) return value;
  const record = value as Record<string, unknown>;
  switch (record[TAG]) {
    case "timestamp":
      return new Timestamp(record.seconds as number, record.nanoseconds as number);
    case "reference":
      return db.doc(record.path as string);
    case "geopoint":
      return new GeoPoint(record.latitude as number, record.longitude as number);
    default:
      return Object.fromEntries(Object.entries(record).map(([key, field]) => [key, decodeValue(db, field)]));
  }
}

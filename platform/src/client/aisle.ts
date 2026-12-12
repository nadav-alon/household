import {
  collection,
  deleteField,
  doc,
  getDoc,
  serverTimestamp,
  writeBatch,
  type Firestore,
} from "firebase/firestore";
import {
  AISLE_NAMES_COLLECTION,
  AISLES_COLLECTION,
  aisleId,
  aisleNameKey,
  aisleNameReservationSchema,
  aisleSchema,
  type Aisle,
  type AisleId,
} from "../catalogue/aisle.ts";

/** Reads an Aisle that must exist: the server when online, the local cache offline. */
async function readAisle(db: Firestore, id: AisleId): Promise<Aisle> {
  const snapshot = await getDoc(doc(db, AISLES_COLLECTION, id));
  if (!snapshot.exists()) throw new Error(`No Aisle ${JSON.stringify(id)}`);
  return aisleSchema.parse(snapshot.data());
}

/**
 * Creates an Aisle and takes the reservation on its name in one batch, so a name a live Aisle holds
 * (ignoring case and surrounding spaces) is refused by `firestore.rules` with `permission-denied`.
 * A name with no storable key throws before anything is sent. Nothing is read, so offline the
 * batch applies to the local cache at once and the returned promise, which yields the new Aisle's
 * id, settles once the server has answered.
 */
export async function createAisle(db: Firestore, name: string): Promise<AisleId> {
  const aisle = aisleSchema.parse({ name });
  const ref = doc(collection(db, AISLES_COLLECTION));
  const id = aisleId(ref.id);
  const batch = writeBatch(db);
  batch.set(ref, aisle);
  batch.set(doc(db, AISLE_NAMES_COLLECTION, aisleNameKey(name)), aisleNameReservationSchema.parse({ aisleId: id }));
  await batch.commit();
  return id;
}

/**
 * Renames a live Aisle. A name with another key moves the reservation in the same batch: the old
 * one is released and the new one taken, so a name a live Aisle holds is refused with
 * `permission-denied`. A name that differs only in case or surrounding spaces keeps it. Reads the
 * Aisle first (the cache when offline) and throws, sending nothing, when it is missing or
 * soft-deleted.
 */
export async function renameAisle(db: Firestore, id: AisleId, name: string): Promise<void> {
  const current = await readAisle(db, id);
  if (current.deletedAt !== undefined) throw new Error(`Aisle ${JSON.stringify(id)} is soft-deleted`);
  const next = aisleSchema.parse({ name });
  const batch = writeBatch(db);
  batch.update(doc(db, AISLES_COLLECTION, id), { name });
  if (aisleNameKey(current.name) !== aisleNameKey(next.name)) {
    batch.delete(doc(db, AISLE_NAMES_COLLECTION, aisleNameKey(current.name)));
    batch.set(doc(db, AISLE_NAMES_COLLECTION, aisleNameKey(next.name)), aisleNameReservationSchema.parse({ aisleId: id }));
  }
  await batch.commit();
}

/**
 * Soft-deletes a live Aisle and releases its name's reservation in one batch, so the name is free
 * for a new Aisle. CatalogueItems that still carry the Aisle keep its id. Reads the Aisle first (the
 * cache when offline) and throws, sending nothing, when it is missing or already soft-deleted.
 */
export async function softDeleteAisle(db: Firestore, id: AisleId): Promise<void> {
  const current = await readAisle(db, id);
  if (current.deletedAt !== undefined) throw new Error(`Aisle ${JSON.stringify(id)} is soft-deleted`);
  const batch = writeBatch(db);
  batch.update(doc(db, AISLES_COLLECTION, id), { deletedAt: serverTimestamp() });
  batch.delete(doc(db, AISLE_NAMES_COLLECTION, aisleNameKey(current.name)));
  await batch.commit();
}

/**
 * Restores a soft-deleted Aisle and takes its name's reservation again in one batch; a live Aisle
 * that took the name meanwhile makes the rules refuse it with `permission-denied`. Reads the Aisle
 * first (the cache when offline) and throws, sending nothing, when it is missing or live.
 */
export async function restoreAisle(db: Firestore, id: AisleId): Promise<void> {
  const current = await readAisle(db, id);
  if (current.deletedAt === undefined) throw new Error(`Aisle ${JSON.stringify(id)} is not soft-deleted`);
  const batch = writeBatch(db);
  batch.update(doc(db, AISLES_COLLECTION, id), { deletedAt: deleteField() });
  batch.set(doc(db, AISLE_NAMES_COLLECTION, aisleNameKey(current.name)), aisleNameReservationSchema.parse({ aisleId: id }));
  await batch.commit();
}

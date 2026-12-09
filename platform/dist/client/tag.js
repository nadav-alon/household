import { collection, deleteField, doc, getDoc, serverTimestamp, writeBatch, } from "firebase/firestore";
import { TAG_NAMES_COLLECTION, TAGS_COLLECTION, tagId, tagNameKey, tagNameReservationSchema, tagSchema, } from "../catalogue/tag.js";
/** Reads a Tag that must exist: the server when online, the local cache offline. */
async function readTag(db, id) {
    const snapshot = await getDoc(doc(db, TAGS_COLLECTION, id));
    if (!snapshot.exists())
        throw new Error(`No Tag ${JSON.stringify(id)}`);
    return tagSchema.parse(snapshot.data());
}
/**
 * Creates a Tag and takes the reservation on its name in one batch, so a name a live Tag holds
 * (ignoring case and surrounding spaces) is refused by `firestore.rules` with `permission-denied`.
 * A name with no storable key throws before anything is sent. Nothing is read, so offline the
 * batch applies to the local cache at once and the returned promise, which yields the new Tag's
 * id, settles once the server has answered.
 */
export async function createTag(db, name) {
    const tag = tagSchema.parse({ name });
    const ref = doc(collection(db, TAGS_COLLECTION));
    const id = tagId(ref.id);
    const batch = writeBatch(db);
    batch.set(ref, tag);
    batch.set(doc(db, TAG_NAMES_COLLECTION, tagNameKey(name)), tagNameReservationSchema.parse({ tagId: id }));
    await batch.commit();
    return id;
}
/**
 * Renames a live Tag. A name with another key moves the reservation in the same batch: the old
 * one is released and the new one taken, so a name a live Tag holds is refused with
 * `permission-denied`. A name that differs only in case or surrounding spaces keeps it. Reads the
 * Tag first (the cache when offline) and throws, sending nothing, when it is missing or
 * soft-deleted.
 */
export async function renameTag(db, id, name) {
    const current = await readTag(db, id);
    if (current.deletedAt !== undefined)
        throw new Error(`Tag ${JSON.stringify(id)} is soft-deleted`);
    const next = tagSchema.parse({ name });
    const batch = writeBatch(db);
    batch.update(doc(db, TAGS_COLLECTION, id), { name });
    if (tagNameKey(current.name) !== tagNameKey(next.name)) {
        batch.delete(doc(db, TAG_NAMES_COLLECTION, tagNameKey(current.name)));
        batch.set(doc(db, TAG_NAMES_COLLECTION, tagNameKey(next.name)), tagNameReservationSchema.parse({ tagId: id }));
    }
    await batch.commit();
}
/**
 * Soft-deletes a live Tag and releases its name's reservation in one batch, so the name is free
 * for a new Tag. CatalogueItems that still carry the Tag keep its id. Reads the Tag first (the
 * cache when offline) and throws, sending nothing, when it is missing or already soft-deleted.
 */
export async function softDeleteTag(db, id) {
    const current = await readTag(db, id);
    if (current.deletedAt !== undefined)
        throw new Error(`Tag ${JSON.stringify(id)} is soft-deleted`);
    const batch = writeBatch(db);
    batch.update(doc(db, TAGS_COLLECTION, id), { deletedAt: serverTimestamp() });
    batch.delete(doc(db, TAG_NAMES_COLLECTION, tagNameKey(current.name)));
    await batch.commit();
}
/**
 * Restores a soft-deleted Tag and takes its name's reservation again in one batch; a live Tag
 * that took the name meanwhile makes the rules refuse it with `permission-denied`. Reads the Tag
 * first (the cache when offline) and throws, sending nothing, when it is missing or live.
 */
export async function restoreTag(db, id) {
    const current = await readTag(db, id);
    if (current.deletedAt === undefined)
        throw new Error(`Tag ${JSON.stringify(id)} is not soft-deleted`);
    const batch = writeBatch(db);
    batch.update(doc(db, TAGS_COLLECTION, id), { deletedAt: deleteField() });
    batch.set(doc(db, TAG_NAMES_COLLECTION, tagNameKey(current.name)), tagNameReservationSchema.parse({ tagId: id }));
    await batch.commit();
}

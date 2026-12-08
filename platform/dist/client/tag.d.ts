import { type Firestore } from "firebase/firestore";
import { type TagId } from "../catalogue/tag.ts";
/**
 * Creates a Tag and takes the reservation on its name in one batch, so a name a live Tag holds
 * (ignoring case and surrounding spaces) is refused by `firestore.rules` with `permission-denied`.
 * A name with no storable key throws before anything is sent. Nothing is read, so offline the
 * batch applies to the local cache at once and the returned promise, which yields the new Tag's
 * id, settles once the server has answered.
 */
export declare function createTag(db: Firestore, name: string): Promise<TagId>;
/**
 * Renames a live Tag. A name with another key moves the reservation in the same batch: the old
 * one is released and the new one taken, so a name a live Tag holds is refused with
 * `permission-denied`. A name that differs only in case or surrounding spaces keeps it. Reads the
 * Tag first (the cache when offline) and throws, sending nothing, when it is missing or
 * soft-deleted.
 */
export declare function renameTag(db: Firestore, id: TagId, name: string): Promise<void>;
/**
 * Soft-deletes a live Tag and releases its name's reservation in one batch, so the name is free
 * for a new Tag. CatalogueItems that still carry the Tag keep its id. Reads the Tag first (the
 * cache when offline) and throws, sending nothing, when it is missing or already soft-deleted.
 */
export declare function softDeleteTag(db: Firestore, id: TagId): Promise<void>;
/**
 * Restores a soft-deleted Tag and takes its name's reservation again in one batch; a live Tag
 * that took the name meanwhile makes the rules refuse it with `permission-denied`. Reads the Tag
 * first (the cache when offline) and throws, sending nothing, when it is missing or live.
 */
export declare function restoreTag(db: Firestore, id: TagId): Promise<void>;

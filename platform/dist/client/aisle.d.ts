import { type Firestore } from "firebase/firestore";
import { type AisleId } from "../catalogue/aisle.ts";
/**
 * Creates an Aisle and takes the reservation on its name in one batch, so a name a live Aisle holds
 * (ignoring case and surrounding spaces) is refused by `firestore.rules` with `permission-denied`.
 * A name with no storable key throws before anything is sent. Nothing is read, so offline the
 * batch applies to the local cache at once and the returned promise, which yields the new Aisle's
 * id, settles once the server has answered.
 */
export declare function createAisle(db: Firestore, name: string): Promise<AisleId>;
/**
 * Renames a live Aisle. A name with another key moves the reservation in the same batch: the old
 * one is released and the new one taken, so a name a live Aisle holds is refused with
 * `permission-denied`. A name that differs only in case or surrounding spaces keeps it. Reads the
 * Aisle first (the cache when offline) and throws, sending nothing, when it is missing or
 * soft-deleted.
 */
export declare function renameAisle(db: Firestore, id: AisleId, name: string): Promise<void>;
/**
 * Soft-deletes a live Aisle and releases its name's reservation in one batch, so the name is free
 * for a new Aisle. CatalogueItems that still carry the Aisle keep its id. Reads the Aisle first (the
 * cache when offline) and throws, sending nothing, when it is missing or already soft-deleted.
 */
export declare function softDeleteAisle(db: Firestore, id: AisleId): Promise<void>;
/**
 * Restores a soft-deleted Aisle and takes its name's reservation again in one batch; a live Aisle
 * that took the name meanwhile makes the rules refuse it with `permission-denied`. Reads the Aisle
 * first (the cache when offline) and throws, sending nothing, when it is missing or live.
 */
export declare function restoreAisle(db: Firestore, id: AisleId): Promise<void>;

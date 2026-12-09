import { collection, onSnapshot, type Firestore, type Unsubscribe } from "firebase/firestore";
import { type CatalogueItem } from "../catalogue/catalogue-item.ts";
import { type Item, type ItemId } from "../core/item.ts";
/** An Item joined with its CatalogueItem, as both are stored, under the Item's id. */
export type WatchedItem = {
    readonly id: ItemId;
    readonly item: Item;
    /** `null` when the Item has no CatalogueItem (yet): the rules allow it, and `readItems` returns such Items too. */
    readonly catalogueItem: CatalogueItem | null;
};
export type WatchItemsOptions = {
    /** Also deliver Items whose Item or CatalogueItem is soft-deleted. Off by default. */
    readonly includeDeleted?: boolean;
    /** Receives the message for each document left out as malformed; defaults to `console.warn`. */
    readonly warn?: (message: string) => void;
    /**
     * Passed straight to Firestore's `onSnapshot` for both listeners. Left out, Firestore logs the
     * error and that listener stops.
     */
    readonly onError?: (error: Error) => void;
};
type RawDocs = ReadonlyMap<string, Record<string, unknown>>;
/**
 * Joins Items to CatalogueItems by id. An Item whose Item document fails `itemSchema`, or whose
 * CatalogueItem fails `catalogueItemSchema`, is left out with a warning naming its id; the others
 * are returned. An Item with no CatalogueItem is returned with `catalogueItem: null`, and a
 * CatalogueItem with no Item is ignored. Documents are parsed before the soft-delete check, so a
 * malformed `deletedAt` warns instead of passing for a deletion.
 */
export declare function joinItems(items: RawDocs, catalogueItems: RawDocs, options?: Pick<WatchItemsOptions, "includeDeleted" | "warn">): WatchedItem[];
/** The Firestore calls `watchItems` makes, injectable so a test can observe them. */
export type WatchItemsDeps = {
    readonly collection: typeof collection;
    readonly onSnapshot: typeof onSnapshot;
};
/**
 * Calls `onChange` with every Item joined to its CatalogueItem, now and whenever either
 * collection changes; nothing is delivered until both have answered. An Item with a malformed
 * Item or CatalogueItem document is left out with a warning naming its id; one with no
 * CatalogueItem arrives with `catalogueItem: null`. Soft-deleted Items, and those with a
 * soft-deleted CatalogueItem, are left out unless `includeDeleted` is set.
 * Returns the unsubscribe.
 */
export declare function watchItems(db: Firestore, onChange: (items: WatchedItem[]) => void, options?: WatchItemsOptions): Unsubscribe;
/** `watchItems` with the calls injected; `index.ts` does not export it. */
export declare function watchItemsWith(deps: WatchItemsDeps, db: Firestore, onChange: (items: WatchedItem[]) => void, options?: WatchItemsOptions): Unsubscribe;
export {};

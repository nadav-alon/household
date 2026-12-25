import { type Firestore } from "firebase/firestore";
import { type CatalogueItem } from "../catalogue/catalogue-item.ts";
import type { Barcode } from "../core/barcode.ts";
import { type Item, type ItemId } from "../core/item.ts";
/** What a caller supplies to add a CatalogueItem: the Item's own fields and its catalogue data. */
export type NewCatalogueItem = Pick<Item, "name"> & Partial<Pick<Item, "state">> & Pick<CatalogueItem, "categoryId" | "necessity"> & Partial<Pick<CatalogueItem, "shopId" | "aisleId" | "tagIds">> & {
    /** Scanned or entered for the new Item; an Item already holding it loses it in the same batch. */
    readonly barcode?: Barcode;
};
/**
 * Adds a new Item and its CatalogueItem in one batch, and bumps the `referenceCount` of the
 * Category (and of the Shop override, when set) the way `firestore.rules` requires. Both documents
 * are parsed with data-platform's own schemas first; a refusal throws before anything is sent.
 * A `barcode` the Item takes is removed, in the same batch, from every Item holding it (soft-deleted
 * ones included, so the GTIN lands on the live Item; do not add a `deletedAt` filter). The holders
 * are found by an awaited query that offline reads the local cache only, so a holder not cached is
 * not found. Without a `barcode` nothing is awaited offline: the batch applies to the local cache
 * at once and the returned promise settles once the server has answered.
 * Rejects with Firestore's `permission-denied` when the signed-in user is not a Member, or when the
 * Category or Shop is missing or soft-deleted. Returns the new Item's id.
 */
export declare function addCatalogueItem(db: Firestore, input: NewCatalogueItem): Promise<ItemId>;

import {
  arrayRemove,
  collection,
  doc,
  getDocs,
  increment,
  query,
  where,
  writeBatch,
  type Firestore,
} from "firebase/firestore";
import {
  catalogueItemSchema,
  CATALOGUE_ITEMS_COLLECTION,
  type CatalogueItem,
} from "../catalogue/catalogue-item.ts";
import { CATEGORIES_COLLECTION, type CategoryId } from "../catalogue/category.ts";
import { SHOPS_COLLECTION } from "../catalogue/shop.ts";
import type { Barcode } from "../core/barcode.ts";
import { isLive } from "../core/deleted-at.ts";
import {
  ITEMS_COLLECTION,
  itemId,
  itemSchema,
  type Item,
  type ItemId,
} from "../core/item.ts";

/** What a caller supplies to add a CatalogueItem: the Item's own fields and its catalogue data. */
export type NewCatalogueItem = Pick<Item, "name"> &
  Partial<Pick<Item, "state">> &
  Pick<CatalogueItem, "categoryId" | "necessity"> &
  Partial<Pick<CatalogueItem, "shopId" | "aisleId" | "tagIds">> & {
    /** Scanned or entered for the new Item; an Item already holding it loses it in the same batch. */
    readonly barcode?: Barcode;
  };

/** Thrown by `addCatalogueItem` when a live Item in the Category already has the name. */
export class ItemNameTakenError extends Error {
  readonly categoryId: CategoryId;
  readonly itemName: string;

  constructor(categoryId: CategoryId, itemName: string) {
    super(
      `An Item named ${JSON.stringify(itemName)} already exists in Category ${JSON.stringify(categoryId)}`,
    );
    this.name = "ItemNameTakenError";
    this.categoryId = categoryId;
    this.itemName = itemName;
  }
}

/** What Item names are compared by: case and surrounding spaces don't tell two Items apart. */
function comparableName(name: string): string {
  return name.trim().toLowerCase();
}

/** Whether a live Item in Category `categoryId` has the name `name`. */
async function isNameTaken(db: Firestore, categoryId: CategoryId, name: string) {
  const [inCategory, items] = await Promise.all([
    getDocs(
      query(collection(db, CATALOGUE_ITEMS_COLLECTION), where("categoryId", "==", categoryId)),
    ),
    getDocs(collection(db, ITEMS_COLLECTION)),
  ]);
  const ids = new Set(inCategory.docs.filter((d) => isLive(d.data())).map((d) => d.id));
  const wanted = comparableName(name);
  return items.docs.some((d) => {
    const { name: held } = d.data();
    return ids.has(d.id) && isLive(d.data()) && typeof held === "string" && comparableName(held) === wanted;
  });
}

/** The Items currently holding `barcode`, live or soft-deleted. */
async function readBarcodeHolders(db: Firestore, barcode: Barcode) {
  const snapshot = await getDocs(
    query(collection(db, ITEMS_COLLECTION), where("barcodes", "array-contains", barcode)),
  );
  return snapshot.docs;
}

/**
 * Adds a new Item and its CatalogueItem in one batch, and bumps the `referenceCount` of the
 * Category (and of the Shop override, when set) the way `firestore.rules` requires. Both documents
 * are parsed with data-platform's own schemas first; a refusal throws before anything is sent.
 * A `barcode` the Item takes is removed, in the same batch, from every Item holding it (soft-deleted
 * ones included, so the GTIN lands on the live Item; do not add a `deletedAt` filter). The holders
 * are found by an awaited query that offline reads the local cache only, so a holder not cached is
 * not found. Offline the batch applies to the local cache once the reads have answered from it,
 * and the returned promise settles once the server has answered.
 * Rejects with `ItemNameTakenError`, writing nothing, when a live Item in the Category already has the
 * name, ignoring case and surrounding spaces. That is a read before the write, not a rule: offline
 * it sees only cached Items, and two adds at once can both land.
 * Rejects with Firestore's `permission-denied` when the signed-in user is not a Member, or when the
 * Category or Shop is missing or soft-deleted. Returns the new Item's id.
 */
export async function addCatalogueItem(
  db: Firestore,
  input: NewCatalogueItem,
): Promise<ItemId> {
  const item = itemSchema.parse({
    name: input.name,
    state: input.state ?? "enough",
    // Optional key only when set: Firestore rejects an explicit `undefined` field.
    ...(input.barcode !== undefined && { barcodes: [input.barcode] }),
  });
  const catalogueItem = catalogueItemSchema.parse({
    categoryId: input.categoryId,
    necessity: input.necessity,
    // Optional keys only when set: Firestore rejects an explicit `undefined` field.
    ...(input.shopId !== undefined && { shopId: input.shopId }),
    ...(input.aisleId !== undefined && { aisleId: input.aisleId }),
    ...(input.tagIds !== undefined && { tagIds: input.tagIds }),
  });
  if (await isNameTaken(db, catalogueItem.categoryId, item.name)) {
    throw new ItemNameTakenError(catalogueItem.categoryId, item.name);
  }
  const itemRef = doc(collection(db, ITEMS_COLLECTION));
  const id = itemId(itemRef.id);

  const holders =
    input.barcode === undefined ? [] : await readBarcodeHolders(db, input.barcode);

  const batch = writeBatch(db);
  for (const holder of holders)
    batch.update(holder.ref, { barcodes: arrayRemove(input.barcode) });
  batch.set(itemRef, item);
  batch.set(doc(db, CATALOGUE_ITEMS_COLLECTION, id), catalogueItem);
  batch.update(doc(db, CATEGORIES_COLLECTION, catalogueItem.categoryId), {
    referenceCount: increment(1),
  });
  if (catalogueItem.shopId !== undefined) {
    batch.update(doc(db, SHOPS_COLLECTION, catalogueItem.shopId), {
      referenceCount: increment(1),
    });
  }
  await batch.commit();
  return id;
}

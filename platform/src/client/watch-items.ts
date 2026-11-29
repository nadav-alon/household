import { collection, onSnapshot, type Firestore, type Unsubscribe } from "firebase/firestore";
import { CATALOGUE_ITEMS_COLLECTION, catalogueItemSchema, type CatalogueItem } from "../catalogue/catalogue-item.ts";
import { isLive } from "../core/deleted-at.ts";
import { ITEMS_COLLECTION, itemId, itemSchema, type Item, type ItemId } from "../core/item.ts";

/** An Item joined with its CatalogueItem, as both are stored, under the Item's id. */
export type WatchedItem = {
  readonly id: ItemId;
  readonly item: Item;
  readonly catalogueItem: CatalogueItem;
};

export type WatchItemsOptions = {
  /** Also deliver Items whose Item or CatalogueItem is soft-deleted. Off by default. */
  readonly includeDeleted?: boolean;
  /** Receives the message for each document left out as malformed; defaults to `console.warn`. */
  readonly warn?: (message: string) => void;
  readonly onError?: (error: Error) => void;
};

type RawDocs = ReadonlyMap<string, Record<string, unknown>>;

/**
 * Joins Items to CatalogueItems by id. An Item whose Item document fails `itemSchema`, whose
 * CatalogueItem fails `catalogueItemSchema`, or that has no CatalogueItem, is left out with a
 * warning naming its id; the others are returned. A CatalogueItem with no Item is ignored.
 */
export function joinItems(
  items: RawDocs,
  catalogueItems: RawDocs,
  options: Pick<WatchItemsOptions, "includeDeleted" | "warn"> = {},
): WatchedItem[] {
  const warn = options.warn ?? console.warn;
  const joined: WatchedItem[] = [];
  for (const [id, itemData] of items) {
    const catalogueData = catalogueItems.get(id);
    if (!options.includeDeleted && (!isLive(itemData) || (catalogueData && !isLive(catalogueData)))) {
      continue;
    }
    const item = itemSchema.safeParse(itemData);
    if (!item.success) {
      warn(`Skipping malformed Item ${JSON.stringify(id)}: ${item.error.message}`);
      continue;
    }
    if (catalogueData === undefined) {
      warn(`Skipping Item ${JSON.stringify(id)}: it has no CatalogueItem`);
      continue;
    }
    const catalogueItem = catalogueItemSchema.safeParse(catalogueData);
    if (!catalogueItem.success) {
      warn(`Skipping Item ${JSON.stringify(id)}: malformed CatalogueItem: ${catalogueItem.error.message}`);
      continue;
    }
    joined.push({ id: itemId(id), item: item.data, catalogueItem: catalogueItem.data });
  }
  return joined;
}

/** The Firestore calls `watchItems` makes, injectable so a test can observe them. */
export type WatchItemsDeps = {
  readonly collection: typeof collection;
  readonly onSnapshot: typeof onSnapshot;
};

const WATCH_ITEMS_DEPS: WatchItemsDeps = { collection, onSnapshot };

/**
 * Calls `onChange` with every Item joined to its CatalogueItem, now and whenever either
 * collection changes; nothing is delivered until both have answered. Soft-deleted Items are left
 * out unless `includeDeleted` is set. A malformed Item is left out with a warning naming its id.
 * Returns the unsubscribe.
 */
export function watchItems(
  db: Firestore,
  onChange: (items: WatchedItem[]) => void,
  options: WatchItemsOptions = {},
): Unsubscribe {
  return watchItemsWith(WATCH_ITEMS_DEPS, db, onChange, options);
}

/** `watchItems` with the calls injected; `index.ts` does not export it. */
export function watchItemsWith(
  deps: WatchItemsDeps,
  db: Firestore,
  onChange: (items: WatchedItem[]) => void,
  options: WatchItemsOptions = {},
): Unsubscribe {
  let items: RawDocs | undefined;
  let catalogueItems: RawDocs | undefined;
  const emit = () => {
    if (items && catalogueItems) onChange(joinItems(items, catalogueItems, options));
  };
  const toMap = (snapshot: { docs: { id: string; data(): Record<string, unknown> }[] }): RawDocs =>
    new Map(snapshot.docs.map((document) => [document.id, document.data()]));
  const stopItems = deps.onSnapshot(
    deps.collection(db, ITEMS_COLLECTION),
    (snapshot) => {
      items = toMap(snapshot);
      emit();
    },
    options.onError,
  );
  const stopCatalogue = deps.onSnapshot(
    deps.collection(db, CATALOGUE_ITEMS_COLLECTION),
    (snapshot) => {
      catalogueItems = toMap(snapshot);
      emit();
    },
    options.onError,
  );
  return () => {
    stopItems();
    stopCatalogue();
  };
}

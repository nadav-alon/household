import { collection, onSnapshot, type Firestore, type Unsubscribe } from "firebase/firestore";
import { CATALOGUE_ITEMS_COLLECTION, catalogueItemSchema, type CatalogueItem } from "../catalogue/catalogue-item.ts";
import { isLive } from "../core/deleted-at.ts";
import { ITEMS_COLLECTION, isItemId, itemSchema, type Item, type ItemId } from "../core/item.ts";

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
export function joinItems(
  items: RawDocs,
  catalogueItems: RawDocs,
  options: Pick<WatchItemsOptions, "includeDeleted" | "warn"> = {},
): WatchedItem[] {
  const warn = options.warn ?? console.warn;
  const joined: WatchedItem[] = [];
  for (const [id, itemData] of items) {
    const item = itemSchema.safeParse(itemData);
    if (!item.success) {
      warn(`Skipping malformed Item ${JSON.stringify(id)}: ${item.error.message}`);
      continue;
    }
    const catalogueData = catalogueItems.get(id);
    let catalogueItem: CatalogueItem | null = null;
    if (catalogueData !== undefined) {
      const parsed = catalogueItemSchema.safeParse(catalogueData);
      if (!parsed.success) {
        warn(`Skipping Item ${JSON.stringify(id)}: malformed CatalogueItem: ${parsed.error.message}`);
        continue;
      }
      catalogueItem = parsed.data;
    }
    if (!options.includeDeleted && (!isLive(item.data) || (catalogueItem && !isLive(catalogueItem)))) {
      continue;
    }
    if (!isItemId(id)) {
      warn(`Skipping Item ${JSON.stringify(id)}: not a valid ItemId`);
      continue;
    }
    joined.push({ id, item: item.data, catalogueItem });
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
 * collection changes; nothing is delivered until both have answered. An Item with a malformed
 * Item or CatalogueItem document is left out with a warning naming its id; one with no
 * CatalogueItem arrives with `catalogueItem: null`. Soft-deleted Items, and those with a
 * soft-deleted CatalogueItem, are left out unless `includeDeleted` is set.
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
  const listen = (path: string, assign: (docs: RawDocs) => void) =>
    deps.onSnapshot(
      deps.collection(db, path),
      (snapshot) => {
        assign(toMap(snapshot));
        emit();
      },
      options.onError,
    );
  const stopItems = listen(ITEMS_COLLECTION, (docs) => (items = docs));
  const stopCatalogue = listen(CATALOGUE_ITEMS_COLLECTION, (docs) => (catalogueItems = docs));
  return () => {
    stopItems();
    stopCatalogue();
  };
}

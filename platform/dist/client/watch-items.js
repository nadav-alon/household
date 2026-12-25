import { collection, onSnapshot } from "firebase/firestore";
import { CATALOGUE_ITEMS_COLLECTION, catalogueItemSchema } from "../catalogue/catalogue-item.js";
import { isLive } from "../core/deleted-at.js";
import { ITEMS_COLLECTION, isItemId, itemSchema } from "../core/item.js";
/**
 * Joins Items to CatalogueItems by id. An Item whose Item document fails `itemSchema`, or whose
 * CatalogueItem fails `catalogueItemSchema`, is left out with a warning naming its id; the others
 * are returned. An Item with no CatalogueItem is returned with `catalogueItem: null`, and a
 * CatalogueItem with no Item is ignored. Documents are parsed before the soft-delete check, so a
 * malformed `deletedAt` warns instead of passing for a deletion.
 */
export function joinItems(items, catalogueItems, options = {}) {
    const warn = options.warn ?? console.warn;
    const joined = [];
    for (const [id, itemData] of items) {
        const item = itemSchema.safeParse(itemData);
        if (!item.success) {
            warn(`Skipping malformed Item ${JSON.stringify(id)}: ${item.error.message}`);
            continue;
        }
        const catalogueData = catalogueItems.get(id);
        let catalogueItem = null;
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
const WATCH_ITEMS_DEPS = { collection, onSnapshot };
/**
 * Calls `onChange` with every Item joined to its CatalogueItem, now and whenever either
 * collection changes; nothing is delivered until both have answered. An Item with a malformed
 * Item or CatalogueItem document is left out with a warning naming its id; one with no
 * CatalogueItem arrives with `catalogueItem: null`. Soft-deleted Items, and those with a
 * soft-deleted CatalogueItem, are left out unless `includeDeleted` is set.
 * Returns the unsubscribe.
 */
export function watchItems(db, onChange, options = {}) {
    return watchItemsWith(WATCH_ITEMS_DEPS, db, onChange, options);
}
/** `watchItems` with the calls injected; `index.ts` does not export it. */
export function watchItemsWith(deps, db, onChange, options = {}) {
    let items;
    let catalogueItems;
    const emit = () => {
        if (items && catalogueItems)
            onChange(joinItems(items, catalogueItems, options));
    };
    const toMap = (snapshot) => new Map(snapshot.docs.map((document) => [document.id, document.data()]));
    const listen = (path, assign) => deps.onSnapshot(deps.collection(db, path), (snapshot) => {
        assign(toMap(snapshot));
        emit();
    }, options.onError);
    const stopItems = listen(ITEMS_COLLECTION, (docs) => (items = docs));
    const stopCatalogue = listen(CATALOGUE_ITEMS_COLLECTION, (docs) => (catalogueItems = docs));
    return () => {
        stopItems();
        stopCatalogue();
    };
}

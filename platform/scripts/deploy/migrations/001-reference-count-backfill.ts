import type { Firestore, QueryDocumentSnapshot } from "firebase-admin/firestore";
import {
  CATALOGUE_ITEMS_COLLECTION,
  CATEGORIES_COLLECTION,
  SHOPS_COLLECTION,
  computeReferenceCounts,
  parseExistingCatalogue,
  type FirestoreDoc,
} from "../../../src/catalogue/index.ts";
import type { Migration } from "../run-migrations.ts";

/** Firestore refuses a batch of more than 500 writes. */
const BATCH_WRITE_LIMIT = 500;

function toFirestoreDocs(docs: readonly QueryDocumentSnapshot[]): FirestoreDoc[] {
  return docs.map((doc) => ({ id: doc.id, data: doc.data() }));
}

/**
 * Writes `counts` onto `collection`, chunked to Firestore's batch limit, skipping any id that
 * already has a referenceCount: once `firestore.rules` (`getAfter`) owns a document's count, a
 * routine redeploy recomputing it from a snapshot that isn't atomic with live client writes would
 * overwrite an accurate count with a stale one.
 */
async function writeReferenceCounts<Id extends string>(
  db: Firestore,
  collection: string,
  counts: ReadonlyMap<Id, number>,
  alreadyCounted: ReadonlySet<string>,
): Promise<void> {
  const pending = Array.from(counts).filter(([id]) => !alreadyCounted.has(id));
  for (let start = 0; start < pending.length; start += BATCH_WRITE_LIMIT) {
    const batch = db.batch();
    for (const [id, referenceCount] of pending.slice(start, start + BATCH_WRITE_LIMIT)) {
      batch.set(db.collection(collection).doc(id), { referenceCount }, { merge: true });
    }
    await batch.commit();
  }
}

/**
 * Recomputes every existing Shop and Category's referenceCount from what currently references it,
 * and writes it onto whichever of them don't have one yet — idempotent. A doc with a malformed
 * `defaultShopId`, `categoryId` or `shopId` is logged and left out rather than aborting the whole
 * backfill.
 */
export const referenceCountBackfill: Migration<Firestore> = {
  id: "001-reference-count-backfill",
  async run(db) {
    const [shopsSnapshot, categoriesSnapshot, catalogueItemsSnapshot] = await Promise.all([
      db.collection(SHOPS_COLLECTION).get(),
      db.collection(CATEGORIES_COLLECTION).get(),
      db.collection(CATALOGUE_ITEMS_COLLECTION).get(),
    ]);

    const { existing, skipped } = parseExistingCatalogue(
      toFirestoreDocs(shopsSnapshot.docs),
      toFirestoreDocs(categoriesSnapshot.docs),
      toFirestoreDocs(catalogueItemsSnapshot.docs),
    );
    for (const doc of skipped) {
      console.warn(`referenceCount backfill: skipping ${doc.collection}/${doc.id}: ${doc.reason}`);
    }

    const { shops, categories } = computeReferenceCounts(existing);

    const shopsAlreadyCounted = new Set(
      shopsSnapshot.docs.filter((doc) => doc.data().referenceCount !== undefined).map((doc) => doc.id),
    );
    const categoriesAlreadyCounted = new Set(
      categoriesSnapshot.docs
        .filter((doc) => doc.data().referenceCount !== undefined)
        .map((doc) => doc.id),
    );

    await writeReferenceCounts(db, SHOPS_COLLECTION, shops, shopsAlreadyCounted);
    await writeReferenceCounts(db, CATEGORIES_COLLECTION, categories, categoriesAlreadyCounted);
  },
};

import type { Firestore } from "firebase-admin/firestore";
import { isLive } from "../../../src/core/deleted-at.ts";
import { ITEM_FOODS_COLLECTION } from "../../../src/core/item.ts";
import { migrationId } from "../../../src/core/migration-id.ts";
import { FOODS_COLLECTION } from "../../../src/nutrition/food.ts";
import type { Migration } from "../run-migrations.ts";

/** Firestore refuses a batch of more than 500 writes. */
const BATCH_WRITE_LIMIT = 500;

export interface FoodLink {
  readonly id: string;
  readonly data: Readonly<Record<string, unknown>>;
}

export interface ItemFoodsPlan {
  /** Item id to the id of the one live Food that links it and holds no claim yet. */
  readonly claims: ReadonlyMap<string, string>;
  /** Item id to every live Food linking it, for each Item with more than one: left unclaimed for a person to resolve. */
  readonly contested: ReadonlyMap<string, readonly string[]>;
}

/**
 * Which `itemFoods/{itemId}` claims to write: one per Item linked by exactly one live Food, unless
 * the Item already has a claim (`claimedItemIds`), which is never overwritten. An Item linked by
 * several live Foods gets no claim and is reported in `contested`.
 */
export function planItemFoods(foods: readonly FoodLink[], claimedItemIds: ReadonlySet<string>): ItemFoodsPlan {
  const linking = new Map<string, string[]>();
  for (const { id, data } of foods) {
    const linked = data.itemId;
    if (typeof linked !== "string" || linked === "" || !isLive(data)) continue;
    linking.set(linked, [...(linking.get(linked) ?? []), id]);
  }
  const claims = new Map<string, string>();
  const contested = new Map<string, readonly string[]>();
  for (const [itemId, foodIds] of linking) {
    if (foodIds.length > 1) contested.set(itemId, foodIds);
    else if (!claimedItemIds.has(itemId)) claims.set(itemId, foodIds[0]!);
  }
  return { claims, contested };
}

/**
 * Writes `itemFoods/{itemId}` for every live Food linked to an Item before claims existed, so
 * `firestore.rules` can require a claim of every live linked Food. Items with several live Foods
 * are logged and left unclaimed; resolving them is a person's call. Idempotent: an existing claim
 * is left alone.
 */
export const itemFoodsBackfill: Migration<Firestore> = {
  id: migrationId("002-item-foods-backfill"),
  async run(db) {
    const [foodsSnapshot, claimsSnapshot] = await Promise.all([
      db.collection(FOODS_COLLECTION).get(),
      db.collection(ITEM_FOODS_COLLECTION).get(),
    ]);
    const { claims, contested } = planItemFoods(
      foodsSnapshot.docs.map((doc) => ({ id: doc.id, data: doc.data() })),
      new Set(claimsSnapshot.docs.map((doc) => doc.id)),
    );
    for (const [itemId, foodIds] of contested) {
      console.warn(`itemFoods backfill: Item ${JSON.stringify(itemId)} has several live Foods (${foodIds.join(", ")}); no claim written`);
    }
    const pending = Array.from(claims);
    for (let start = 0; start < pending.length; start += BATCH_WRITE_LIMIT) {
      const batch = db.batch();
      for (const [itemId, foodId] of pending.slice(start, start + BATCH_WRITE_LIMIT)) {
        batch.set(db.collection(ITEM_FOODS_COLLECTION).doc(itemId), { foodId });
      }
      await batch.commit();
    }
  },
};

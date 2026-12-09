import type { Firestore } from "firebase-admin/firestore";
import { isLive } from "../../../src/core/deleted-at.ts";
import { ITEM_FOODS_COLLECTION, type ItemId, isItemId, itemId } from "../../../src/core/item.ts";
import { migrationId } from "../../../src/core/migration-id.ts";
import { FOODS_COLLECTION, type FoodId, foodId } from "../../../src/nutrition/food.ts";
import type { Migration } from "../run-migrations.ts";

/** Firestore refuses a batch of more than 500 writes. */
const BATCH_WRITE_LIMIT = 500;

export interface FoodLink {
  readonly id: FoodId;
  readonly data: Readonly<Record<string, unknown>>;
}

export interface ItemFoodsPlan {
  /** Item id to the id of the one live Food that links it and does not hold its claim yet. */
  readonly claims: ReadonlyMap<ItemId, FoodId>;
  /** Item id to every live Food linking it, for each Item with more than one: left unclaimed for a person to resolve. */
  readonly contested: ReadonlyMap<ItemId, readonly FoodId[]>;
}

/**
 * Which `itemFoods/{itemId}` claims to write: one per Item linked by exactly one live Food, unless
 * the Item's claim (`existingClaims`, Item id to the Food id it names) already names that Food. A
 * claim naming any other Food is stale (that Food is soft-deleted or no longer links the Item) and is
 * overwritten. An Item linked by several live Foods gets no claim and is reported in `contested`.
 */
export function planItemFoods(foods: readonly FoodLink[], existingClaims: ReadonlyMap<ItemId, string>): ItemFoodsPlan {
  const linking = new Map<ItemId, FoodId[]>();
  for (const { id, data } of foods) {
    const linked = data.itemId;
    if (typeof linked !== "string" || !isItemId(linked) || !isLive(data)) continue;
    linking.set(linked, [...(linking.get(linked) ?? []), id]);
  }
  const claims = new Map<ItemId, FoodId>();
  const contested = new Map<ItemId, readonly FoodId[]>();
  for (const [item, foodIds] of linking) {
    if (foodIds.length > 1) contested.set(item, foodIds);
    else if (existingClaims.get(item) !== foodIds[0]) claims.set(item, foodIds[0]!);
  }
  return { claims, contested };
}

/**
 * Writes `itemFoods/{itemId}` for every live Food linked to an Item before claims existed, so
 * `firestore.rules` can require a claim of every live linked Food. Items with several live Foods
 * are left unclaimed and make the migration throw once every other claim is written, so it is not
 * recorded as applied and deploy stops before the rules ship; resolving them is a person's call.
 * Idempotent: a claim that already names its Food is left alone.
 */
export const itemFoodsBackfill: Migration<Firestore> = {
  id: migrationId("002-item-foods-backfill"),
  async run(db) {
    const [foodsSnapshot, claimsSnapshot] = await Promise.all([
      db.collection(FOODS_COLLECTION).get(),
      db.collection(ITEM_FOODS_COLLECTION).get(),
    ]);
    const existingClaims = new Map<ItemId, string>();
    for (const doc of claimsSnapshot.docs) {
      const claimed = doc.data().foodId;
      if (isItemId(doc.id) && typeof claimed === "string") existingClaims.set(itemId(doc.id), claimed);
    }
    const { claims, contested } = planItemFoods(
      foodsSnapshot.docs.map((doc) => ({ id: foodId(doc.id), data: doc.data() })),
      existingClaims,
    );
    const pending = Array.from(claims);
    for (let start = 0; start < pending.length; start += BATCH_WRITE_LIMIT) {
      const batch = db.batch();
      for (const [item, food] of pending.slice(start, start + BATCH_WRITE_LIMIT)) {
        batch.set(db.collection(ITEM_FOODS_COLLECTION).doc(item), { foodId: food });
      }
      await batch.commit();
    }
    if (contested.size > 0) {
      const lines = Array.from(contested, ([item, foodIds]) => `  Item ${JSON.stringify(item)}: ${foodIds.join(", ")}`);
      throw new Error(
        `itemFoods backfill: these Items have several live Foods; soft-delete or unlink all but one of each, then rerun the deploy:\n${lines.join("\n")}`,
      );
    }
  },
};

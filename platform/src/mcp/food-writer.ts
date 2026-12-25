import { addDoc, collection, deleteField, doc, runTransaction, type Firestore } from "firebase/firestore";
import { z } from "zod";
import { isLive } from "../core/deleted-at.ts";
import { ITEMS_COLLECTION, ITEM_FOODS_COLLECTION, itemIdSchema } from "../core/item.ts";
import { FOODS_COLLECTION, foodId, foodIdSchema, foodSchema, type FoodId } from "../nutrition/food.ts";

/**
 * What a caller supplies to add a Food: a live Food, so never a `deletedAt`, and no key the schema
 * does not name (the stored Food schema is loose; this input is strict). It has no `itemId`: a link
 * is made only by `setFoodItem`, which keeps one live Food per Item.
 */
export const newFoodSchema = foodSchema.omit({ deletedAt: true, itemId: true }).strict();

export type NewFood = z.input<typeof newFoodSchema>;

/**
 * Adds a live Food and returns its id. The input is validated by the Food zod schema before
 * anything is sent, and throws a `ZodError` when it is refused; the write is then checked by
 * `firestore.rules` as the signed-in Member, so a non-Member's write rejects with Firestore's
 * `permission-denied`.
 */
export async function addFood(db: Firestore, input: NewFood): Promise<FoodId> {
  const food = newFoodSchema.parse(input);
  const created = await addDoc(collection(db, FOODS_COLLECTION), food);
  return foodId(created.id);
}

/**
 * Which Food changes and its new Nutrition: `perServing`, `estimated`, `mlPerServing` and
 * `gramsPerServing` and `gramsPerTbsp` are validated as `addFood` validates them, and no other key is accepted.
 */
export const setFoodNutritionSchema = z.strictObject({
  foodId: foodIdSchema,
  perServing: foodSchema.shape.perServing,
  estimated: foodSchema.shape.estimated,
  mlPerServing: foodSchema.shape.mlPerServing.or(z.null()),
  gramsPerServing: foodSchema.shape.gramsPerServing,
  gramsPerTbsp: foodSchema.shape.gramsPerTbsp,
});

export type SetFoodNutrition = z.input<typeof setFoodNutritionSchema>;

/**
 * Replaces a live Food's `perServing` Nutrition and its `estimated` flag (left out clears it: the
 * numbers are then taken from a label or source), keeping its other fields. `mlPerServing` sets a
 * drink's volume per serving; left out it keeps the Food's own, so correcting the Nutrition of a
 * drink never drops its volume; `null` clears it, turning a drink back into a non-drink.
 * `gramsPerServing` sets the mass of one serving in grams, and `gramsPerTbsp` that of a level tablespoon;
 * left out, each keeps the Food's own. Existing
 * Log Entries hold their own snapshot and are not touched.
 * The input is validated by `setFoodNutritionSchema` and the resulting Food by the Food schema
 * before anything is sent; a `ZodError` is thrown when either is refused (so a legacy Food that no
 * longer passes the schema cannot be fixed here), and an `Error` for an unknown or soft-deleted
 * Food. The write is then checked by `firestore.rules` as the signed-in Member.
 */
export async function setFoodNutrition(db: Firestore, input: SetFoodNutrition): Promise<FoodId> {
  const { foodId: id, perServing, estimated, mlPerServing, gramsPerServing, gramsPerTbsp } = setFoodNutritionSchema.parse(input);
  const ref = doc(db, FOODS_COLLECTION, id);
  await runTransaction(db, async (transaction) => {
    const data = (await transaction.get(ref)).data();
    if (data === undefined || !isLive(data)) {
      throw new Error(`No live Food ${JSON.stringify(id)}; see list_foods.`);
    }
    const { estimated: _estimated, mlPerServing: currentMlPerServing, gramsPerServing: currentGramsPerServing, gramsPerTbsp: currentGramsPerTbsp, ...rest } = data;
    const clearMl = mlPerServing === null;
    const nextMlPerServing = clearMl ? undefined : (mlPerServing ?? currentMlPerServing);
    const nextGramsPerServing = gramsPerServing ?? currentGramsPerServing;
    const nextGramsPerTbsp = gramsPerTbsp ?? currentGramsPerTbsp;
    const next = {
      ...rest,
      perServing,
      ...(estimated === undefined ? {} : { estimated }),
      ...(nextMlPerServing === undefined ? {} : { mlPerServing: nextMlPerServing }),
      ...(nextGramsPerServing === undefined ? {} : { gramsPerServing: nextGramsPerServing }),
      ...(nextGramsPerTbsp === undefined ? {} : { gramsPerTbsp: nextGramsPerTbsp }),
    };
    foodSchema.parse(next);
    transaction.update(ref, {
      perServing,
      estimated: estimated ?? deleteField(),
      ...(clearMl ? { mlPerServing: deleteField() } : mlPerServing === undefined ? {} : { mlPerServing }),
      ...(gramsPerServing === undefined ? {} : { gramsPerServing }),
      ...(gramsPerTbsp === undefined ? {} : { gramsPerTbsp }),
    });
  });
  return foodId(id);
}

/**
 * Which Food links to which Item. An `itemId` left out clears the link; no other key is
 * accepted.
 */
export const setFoodItemSchema = z.strictObject({
  foodId: foodIdSchema,
  itemId: itemIdSchema.optional(),
});

export type SetFoodItem = z.input<typeof setFoodItemSchema>;

/**
 * Links a live Food to the live Item it is made from, or clears the link (`itemId` left out),
 * keeping its other fields. At most one live Food links to an Item: linking to an Item another live
 * Food already links to is refused, naming that Food, and linking a Food to its own Item again is a
 * no-op. Throws a `ZodError` for refused input and an `Error` for an unknown or soft-deleted
 * Food, an id that is not a live Item, or an Item already linked. The write is then checked by
 * `firestore.rules` as the signed-in Member.
 */
export async function setFoodItem(db: Firestore, input: SetFoodItem): Promise<FoodId> {
  const { foodId: id, itemId } = setFoodItemSchema.parse(input);
  const ref = doc(db, FOODS_COLLECTION, id);
  await runTransaction(db, async (transaction) => {
    const data = (await transaction.get(ref)).data();
    if (data === undefined || !isLive(data)) {
      throw new Error(`No live Food ${JSON.stringify(id)}; see list_foods.`);
    }
    const previous = typeof data.itemId === "string" && data.itemId !== "" ? data.itemId : undefined;
    // All reads come before the writes: the claim on the new Item, the Food holding it, and the claim on the old one.
    let claimed = false;
    if (itemId !== undefined) {
      const item = (await transaction.get(doc(db, ITEMS_COLLECTION, itemId))).data();
      if (item === undefined || !isLive(item)) {
        throw new Error(`No live Item ${JSON.stringify(itemId)}; see list_items.`);
      }
      const holderId = (await transaction.get(doc(db, ITEM_FOODS_COLLECTION, itemId))).data()?.foodId;
      if (typeof holderId === "string" && holderId !== id) {
        const holder = (await transaction.get(doc(db, FOODS_COLLECTION, holderId))).data();
        if (holder !== undefined && isLive(holder) && holder.itemId === itemId) {
          throw new Error(`Item ${JSON.stringify(itemId)} already has the Food ${JSON.stringify(holderId)}; see list_foods.`);
        }
      }
      claimed = true;
    }
    const released =
      previous !== undefined &&
      previous !== itemId &&
      (await transaction.get(doc(db, ITEM_FOODS_COLLECTION, previous))).data()?.foodId === id;
    const { itemId: _itemId, ...rest } = data;
    // Guard only: the parse result is discarded; a stored Food that is already invalid must not be relinked.
    foodSchema.parse({ ...rest, ...(itemId === undefined ? {} : { itemId }) });
    transaction.update(ref, { itemId: itemId ?? deleteField() });
    if (released && previous !== undefined) transaction.delete(doc(db, ITEM_FOODS_COLLECTION, previous));
    if (claimed && itemId !== undefined) transaction.set(doc(db, ITEM_FOODS_COLLECTION, itemId), { foodId: id });
  });
  return foodId(id);
}

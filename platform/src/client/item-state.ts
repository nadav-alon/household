import { collection, doc, serverTimestamp, writeBatch, type Firestore } from "firebase/firestore";
import { ITEMS_COLLECTION, type ItemId } from "../core/item.ts";
import type { State } from "../core/state.ts";
import { stateHistoryCollectionPath } from "../core/state-history.ts";

/** The Firestore calls `setItemState` makes, injectable so a test can observe them. */
export type ItemStateDeps = {
  readonly doc: typeof doc;
  readonly collection: typeof collection;
  readonly serverTimestamp: typeof serverTimestamp;
  readonly writeBatch: typeof writeBatch;
};

const ITEM_STATE_DEPS: ItemStateDeps = { doc, collection, serverTimestamp, writeBatch };

/**
 * Sets an Item's State and appends the State history entry, stamped by the server, in one batch.
 * Nothing is read first, so nothing is refused here: it applies to the local cache at once and,
 * offline, reaches the server when the connection returns; the returned promise settles only once
 * the server has answered. `firestore.rules` check the batch as the signed-in Member, so a
 * non-Member's rejects with `permission-denied`, and an unknown Item rejects as an update of a
 * missing document. A caller that must refuse a soft-deleted Item reads it first.
 */
export function setItemState(db: Firestore, id: ItemId, state: State): Promise<void> {
  return setItemStateWith(ITEM_STATE_DEPS, db, id, state);
}

/** `setItemState` with the calls injected; `index.ts` does not export it. */
export async function setItemStateWith(
  deps: ItemStateDeps,
  db: Firestore,
  id: ItemId,
  state: State,
): Promise<void> {
  const batch = deps.writeBatch(db);
  batch.update(deps.doc(db, ITEMS_COLLECTION, id), { state });
  batch.set(deps.doc(deps.collection(db, stateHistoryCollectionPath(id))), {
    state,
    at: deps.serverTimestamp(),
  });
  await batch.commit();
}

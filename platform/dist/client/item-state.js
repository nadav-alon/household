import { collection, doc, serverTimestamp, writeBatch } from "firebase/firestore";
import { ITEMS_COLLECTION } from "../core/item.js";
import { stateHistoryCollectionPath } from "../core/state-history.js";
const ITEM_STATE_DEPS = { doc, collection, serverTimestamp, writeBatch };
/**
 * Sets an Item's State and appends the State history entry, stamped by the server, in one batch.
 * Nothing is read first, so nothing is refused here: it applies to the local cache at once and,
 * offline, reaches the server when the connection returns; the returned promise settles only once
 * the server has answered. `firestore.rules` check the batch as the signed-in Member, so a
 * non-Member's rejects with `permission-denied`, and an unknown Item rejects once online. A caller that must refuse a soft-deleted Item reads it first.
 */
export function setItemState(db, id, state) {
    return setItemStateWith(ITEM_STATE_DEPS, db, id, state);
}
/** `setItemState` with the calls injected; `index.ts` does not export it. */
export async function setItemStateWith(deps, db, id, state) {
    const batch = deps.writeBatch(db);
    batch.update(deps.doc(db, ITEMS_COLLECTION, id), { state });
    batch.set(deps.doc(deps.collection(db, stateHistoryCollectionPath(id))), {
        state,
        at: deps.serverTimestamp(),
    });
    await batch.commit();
}

import { test } from "node:test";
import assert from "node:assert/strict";
import type { Firestore } from "firebase/firestore";
import { itemId } from "../core/item.ts";
import { setItemStateWith, type ItemStateDeps } from "./item-state.ts";

const db = { name: "fake-db" } as unknown as Firestore;
const STAMP = Symbol("serverTimestamp");

/** Deps whose batch records its writes and whether it committed; no read is possible. */
function recordingDeps() {
  const writes: { op: string; path: string; data: unknown }[] = [];
  let commits = 0;
  const deps = {
    doc: ((parent: Firestore | { path: string }, ...path: string[]) => ({
      path: "path" in parent ? `${parent.path}/auto-id` : path.join("/"),
    })) as unknown as ItemStateDeps["doc"],
    collection: ((_db: Firestore, path: string) => ({ path })) as unknown as ItemStateDeps["collection"],
    serverTimestamp: (() => STAMP) as unknown as ItemStateDeps["serverTimestamp"],
    writeBatch: (() => ({
      update: (ref: { path: string }, data: unknown) => writes.push({ op: "update", path: ref.path, data }),
      set: (ref: { path: string }, data: unknown) => writes.push({ op: "set", path: ref.path, data }),
      commit: async () => {
        commits += 1;
      },
    })) as unknown as ItemStateDeps["writeBatch"],
  } as ItemStateDeps;
  return { deps, writes, commits: () => commits };
}

test("setItemState updates the State and adds one server-stamped State history entry in one commit", async () => {
  const { deps, writes, commits } = recordingDeps();

  await setItemStateWith(deps, db, itemId("milk"), "out");

  assert.deepEqual(writes, [
    { op: "update", path: "items/milk", data: { state: "out" } },
    { op: "set", path: "items/milk/stateHistory/auto-id", data: { state: "out", at: STAMP } },
  ]);
  assert.equal(commits(), 1);
});

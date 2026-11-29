import { test } from "node:test";
import assert from "node:assert/strict";
import { getAuth } from "firebase/auth";
import {
  collection,
  disableNetwork,
  doc,
  enableNetwork,
  getDoc,
  getDocFromServer,
  getDocs,
  getDocsFromServer,
  type Firestore,
} from "firebase/firestore";
import { setItemState } from "../../src/client/index.ts";
import { ITEMS_COLLECTION, itemId } from "../../src/core/item.ts";
import { stateHistoryCollectionPath, stateHistoryEntrySchema } from "../../src/core/state-history.ts";
import { email, type Email } from "../../src/core/email.ts";
import { uid, type Uid } from "../../src/core/uid.ts";
import { signedInClient } from "./mcp-client.ts";
import { seedHousehold, seedItem, seedMember } from "./seed.ts";
import { setupRulesTestEnv } from "./test-env.ts";

const rulesTestEnv = setupRulesTestEnv();

const milk = itemId("milk");

/** Runs `body` signed in as `address`, with their uid, then tears the app down. */
async function asUser(
  address: Email,
  body: (db: Firestore, userUid: Uid) => Promise<void>,
): Promise<void> {
  const { db, close } = await signedInClient(address);
  try {
    const user = getAuth(db.app).currentUser;
    assert.ok(user, "signedInClient signs in");
    await body(db, uid(user.uid));
  } finally {
    await close();
  }
}

const history = async (db: Firestore) => (await getDocs(collection(db, stateHistoryCollectionPath(milk)))).docs.map((d) => d.data());

test("a Member sets an Item's State and one server-stamped State history entry lands with it", async () => {
  await seedHousehold(rulesTestEnv.env, uid("alice"));
  await seedItem(rulesTestEnv.env, milk);
  await asUser(email("member@example.com"), async (db, me) => {
    await seedMember(rulesTestEnv.env, me);

    await setItemState(db, milk, "out");

    assert.equal((await getDoc(doc(db, ITEMS_COLLECTION, milk))).data()?.state, "out");
    const entries = await history(db);
    assert.equal(entries.length, 1);
    assert.ok(stateHistoryEntrySchema.safeParse(entries[0]).success);
    assert.equal(entries[0]?.state, "out");
  });
});

test("a non-Member's setItemState is refused by the rules and writes nothing", async () => {
  await seedHousehold(rulesTestEnv.env, uid("alice"));
  await seedItem(rulesTestEnv.env, milk);
  await asUser(email("mallory@example.com"), async (db) => {
    await assert.rejects(setItemState(db, milk, "out"), { code: "permission-denied" });
  });
  let stored: unknown;
  await rulesTestEnv.env.withSecurityRulesDisabled(async (ctx) => {
    const item = (await ctx.firestore().doc(`${ITEMS_COLLECTION}/${milk}`).get()).data();
    const entries = await ctx.firestore().collection(stateHistoryCollectionPath(milk)).get();
    stored = { state: item?.state, entries: entries.size };
  });
  assert.deepEqual(stored, { state: "enough", entries: 0 });
});

test("offline, setItemState applies to the local cache at once and reaches the server when the connection returns", async () => {
  await seedHousehold(rulesTestEnv.env, uid("alice"));
  await seedItem(rulesTestEnv.env, milk);
  await asUser(email("member@example.com"), async (db, me) => {
    await seedMember(rulesTestEnv.env, me);
    await getDoc(doc(db, ITEMS_COLLECTION, milk));

    await disableNetwork(db);
    const pending = setItemState(db, milk, "out");
    const cached = await getDoc(doc(db, ITEMS_COLLECTION, milk));
    assert.equal(cached.metadata.hasPendingWrites, true);
    assert.equal(cached.data()?.state, "out");
    assert.equal((await history(db)).length, 1);

    await enableNetwork(db);
    await pending;
    const server = await getDocFromServer(doc(db, ITEMS_COLLECTION, milk));
    assert.equal(server.metadata.hasPendingWrites, false);
    assert.equal(server.data()?.state, "out");
    assert.equal((await getDocsFromServer(collection(db, stateHistoryCollectionPath(milk)))).size, 1);
  });
});

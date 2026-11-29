import { test } from "node:test";
import assert from "node:assert/strict";
import { deleteApp, initializeApp, type FirebaseApp } from "firebase/app";
import { connectAuthEmulator, getAuth, GoogleAuthProvider, signInWithCredential } from "firebase/auth";
import {
  collection,
  connectFirestoreEmulator,
  disableNetwork,
  doc,
  enableNetwork,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  type Firestore,
} from "firebase/firestore";
import { setItemState } from "../../src/client/index.ts";
import { ITEMS_COLLECTION, itemId } from "../../src/core/item.ts";
import { stateHistoryCollectionPath, stateHistoryEntrySchema } from "../../src/core/state-history.ts";
import { uid } from "../../src/core/uid.ts";
import { seedHousehold, seedItem, seedMember } from "./seed.ts";
import { setupRulesTestEnv } from "./test-env.ts";

const rulesTestEnv = setupRulesTestEnv();

const projectId = process.env.GCLOUD_PROJECT;
const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST;
const firestoreHost = process.env.FIRESTORE_EMULATOR_HOST;
const milk = itemId("milk");

let appCount = 0;

/** Runs `body` against a fresh app signed in through the Auth emulator as `address`, then tears it down. */
async function asUser(address: string, body: (db: Firestore, userUid: string) => Promise<void>): Promise<void> {
  assert.ok(projectId && authHost && firestoreHost, "run this suite through `npm run test:rules`");
  const app: FirebaseApp = initializeApp({ projectId, apiKey: "fake" }, `client-item-state-${appCount++}`);
  try {
    const auth = getAuth(app);
    connectAuthEmulator(auth, `http://${authHost}`, { disableWarnings: true });
    const idToken = JSON.stringify({ sub: `google-${address}`, email: address, email_verified: true });
    const { user } = await signInWithCredential(auth, GoogleAuthProvider.credential(idToken));
    const db = getFirestore(app);
    const [host, port] = firestoreHost.split(":");
    connectFirestoreEmulator(db, host as string, Number(port), { mockUserToken: await user.getIdToken() });
    await body(db, user.uid);
  } finally {
    await deleteApp(app);
  }
}

const history = async (db: Firestore) => (await getDocs(collection(db, stateHistoryCollectionPath(milk)))).docs.map((d) => d.data());

test("a Member sets an Item's State and one server-stamped State history entry lands with it", async () => {
  await seedHousehold(rulesTestEnv.env, uid("alice"));
  await seedItem(rulesTestEnv.env, milk);
  await asUser("member@example.com", async (db, me) => {
    await seedMember(rulesTestEnv.env, uid(me));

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
  await asUser("mallory@example.com", async (db) => {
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
  await asUser("member@example.com", async (db, me) => {
    await seedMember(rulesTestEnv.env, uid(me));
    await getDoc(doc(db, ITEMS_COLLECTION, milk));

    await disableNetwork(db);
    const pending = setItemState(db, milk, "out");
    const cached = await getDoc(doc(db, ITEMS_COLLECTION, milk));
    assert.equal(cached.metadata.hasPendingWrites, true);
    assert.equal(cached.data()?.state, "out");

    await enableNetwork(db);
    await pending;
    const server = await getDocFromServer(doc(db, ITEMS_COLLECTION, milk));
    assert.equal(server.metadata.hasPendingWrites, false);
    assert.equal(server.data()?.state, "out");
  });
});

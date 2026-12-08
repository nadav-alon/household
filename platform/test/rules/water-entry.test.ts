import { test } from "node:test";
import { assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import { Timestamp, deleteField, serverTimestamp } from "firebase/firestore";
import { WATER_ENTRIES_COLLECTION, WATER_LOGS_COLLECTION } from "../../src/nutrition/water-entry.ts";
import { uid, type Uid } from "../../src/core/uid.ts";
import { assertFixture, type RulesFixture } from "./fixture.ts";
import { seedHousehold, seedMember } from "./seed.ts";
import { setupRulesTestEnv } from "./test-env.ts";

const alice = uid("alice");
const bob = uid("bob");
const mallory = uid("mallory");

const rulesTestEnv = setupRulesTestEnv();

const entriesOf = (owner: Uid) => `${WATER_LOGS_COLLECTION}/${owner}/${WATER_ENTRIES_COLLECTION}`;

const water = { drankAt: new Date(1_700_000_000_000), amountMl: 250 };

async function assertOwnEntry(
  name: string,
  data: Record<string, unknown>,
  expected: RulesFixture["expected"],
): Promise<void> {
  await seedHousehold(rulesTestEnv.env, alice);
  await assertFixture(
    { name, collection: entriesOf(alice), doc: { id: "w1", data }, auth: { uid: alice }, expected },
    rulesTestEnv.env,
  );
}

async function seedEntry(owner: Uid, extra: Record<string, unknown> = {}): Promise<void> {
  await rulesTestEnv.env.withSecurityRulesDisabled(async (context) => {
    await context.firestore().doc(`${entriesOf(owner)}/w1`).set({ ...water, ...extra });
  });
}

const entryDoc = (context: ReturnType<typeof rulesTestEnv.env.authenticatedContext>, owner = alice) =>
  context.firestore().doc(`${entriesOf(owner)}/w1`);

test("water entry: a valid entry, synced or stale, is accepted", async () => {
  await assertOwnEntry("plain", water, "accept");
  await assertOwnEntry("synced", { ...water, googleHealthId: "gh-1" }, "accept");
  await assertOwnEntry("stale", { ...water, googleHealthId: "gh-1", googleHealthStale: true }, "accept");
});

test("water entry: a missing, zero, negative, infinite or non-numeric amount is rejected", async () => {
  await assertOwnEntry("no amount", { drankAt: water.drankAt }, "reject");
  for (const [name, value] of [["zero", 0], ["negative", -1], ["string", "250"], ["infinity", Infinity]] as const) {
    await assertOwnEntry(`amount ${name}`, { ...water, amountMl: value }, "reject");
  }
});

test("water entry: a missing drankAt and bad sync state are rejected", async () => {
  await assertOwnEntry("no drankAt", { amountMl: 250 }, "reject");
  await assertOwnEntry("empty id", { ...water, googleHealthId: "" }, "reject");
  await assertOwnEntry("stale without id", { ...water, googleHealthStale: true }, "reject");
  await assertOwnEntry("stale false", { ...water, googleHealthId: "gh-1", googleHealthStale: false }, "reject");
});

test("water entry: another Member, a non-member and an anonymous caller cannot read or write it", async () => {
  await seedHousehold(rulesTestEnv.env, alice);
  await seedMember(rulesTestEnv.env, bob);
  await seedEntry(alice);
  for (const context of [
    rulesTestEnv.env.authenticatedContext(bob),
    rulesTestEnv.env.authenticatedContext(mallory),
    rulesTestEnv.env.unauthenticatedContext(),
  ]) {
    await assertFails(entryDoc(context).get());
    await assertFails(entryDoc(context).set(water));
    await assertFails(entryDoc(context).update({ amountMl: 300 }));
    await assertFails(context.firestore().collection(entriesOf(alice)).get());
  }
});

test("water entry: the owner reads and edits it, soft-deletes and restores it, but cannot hard delete it", async () => {
  await seedHousehold(rulesTestEnv.env, alice);
  await seedEntry(alice);
  const doc = entryDoc(rulesTestEnv.env.authenticatedContext(alice));
  await assertSucceeds(doc.get());
  await assertSucceeds(doc.update({ amountMl: 300 }));
  await assertFails(doc.update({ amountMl: 0 }));
  await assertSucceeds(doc.update({ deletedAt: serverTimestamp() }));
  await assertSucceeds(doc.update({ deletedAt: deleteField() }));
  await assertFails(doc.delete());
});

test("water entry: a deleted entry changes only its sync state", async () => {
  await seedHousehold(rulesTestEnv.env, alice);
  await seedEntry(alice, { deletedAt: Timestamp.fromMillis(1_700_000_000_000), googleHealthId: "gh-1" });
  const doc = entryDoc(rulesTestEnv.env.authenticatedContext(alice));
  await assertSucceeds(doc.update({ googleHealthStale: true }));
  await assertFails(doc.update({ amountMl: 500 }));
  await assertSucceeds(doc.update({ googleHealthStale: deleteField(), googleHealthId: deleteField() }));
});

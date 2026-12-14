import { test } from "node:test";
import { assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import { Timestamp, deleteField, serverTimestamp } from "firebase/firestore";
import { foodId } from "../../src/nutrition/food.ts";
import { LOG_ENTRIES_COLLECTION, NUTRITION_LOGS_COLLECTION } from "../../src/nutrition/log-entry.ts";
import { uid, type Uid } from "../../src/core/uid.ts";
import { assertFixture, type RulesFixture } from "./fixture.ts";
import { seedHousehold, seedMember } from "./seed.ts";
import { setupRulesTestEnv } from "./test-env.ts";

const alice = uid("alice");
const bob = uid("bob");
const mallory = uid("mallory");

const rulesTestEnv = setupRulesTestEnv();

const entriesOf = (owner: Uid) => `${NUTRITION_LOGS_COLLECTION}/${owner}/${LOG_ENTRIES_COLLECTION}`;

const nutrition = { kcal: 975, proteinG: 45, carbsG: 105, fatG: 37.5 };

// 975 kcal, 45 g protein, 105 g carbs and 37.5 g fat over 1.5 servings: 650, 30, 70 and 25 per serving.
const oneServing = { kcal: 650, proteinG: 30, carbsG: 70, fatG: 25 };
const twoServings = { kcal: 1300, proteinG: 60, carbsG: 140, fatG: 50 };

const foodEntry = {
  eatenAt: new Date(1_700_000_000_000),
  mealType: "lunch",
  source: { kind: "food", foodId: foodId("schnitzel") },
  name: "Schnitzel plate",
  servings: 1.5,
  nutrition,
};

const quickEntry = { ...foodEntry, source: { kind: "quick" }, mealType: "snack", servings: 1, nutrition: oneServing };

async function assertOwnEntry(
  name: string,
  data: Record<string, unknown>,
  expected: RulesFixture["expected"],
): Promise<void> {
  await seedHousehold(rulesTestEnv.env, alice);
  await assertFixture(
    { name, collection: entriesOf(alice), doc: { id: "e1", data }, auth: { uid: alice }, expected },
    rulesTestEnv.env,
  );
}

async function seedEntry(owner: Uid, extra: Record<string, unknown> = {}): Promise<void> {
  await rulesTestEnv.env.withSecurityRulesDisabled(async (context) => {
    await context.firestore().doc(`${entriesOf(owner)}/e1`).set({ ...foodEntry, ...extra });
  });
}

const entryDoc = (context: ReturnType<typeof rulesTestEnv.env.authenticatedContext>, owner = alice) =>
  context.firestore().doc(`${entriesOf(owner)}/e1`);

test("collection validation: a valid food entry and a valid quick entry are accepted", async () => {
  await assertOwnEntry("food entry", foodEntry, "accept");
  await assertOwnEntry("quick entry", quickEntry, "accept");
  await assertOwnEntry("synced entry", { ...foodEntry, googleHealthId: "gh-1" }, "accept");
  await assertOwnEntry("stale synced entry", { ...foodEntry, googleHealthId: "gh-1", googleHealthStale: true }, "accept");
});

test("collection validation: googleHealthStale without googleHealthId, or false, is rejected", async () => {
  await assertOwnEntry("stale without id", { ...foodEntry, googleHealthStale: true }, "reject");
  await assertOwnEntry("stale false", { ...foodEntry, googleHealthId: "gh-1", googleHealthStale: false }, "reject");
});

test("collection validation: the hydration data point id mirrors googleHealthId", async () => {
  await assertOwnEntry("hydration synced", { ...foodEntry, hydrationGoogleHealthId: "gh-h1" }, "accept");
  await assertOwnEntry(
    "hydration stale",
    { ...foodEntry, hydrationGoogleHealthId: "gh-h1", hydrationGoogleHealthStale: true },
    "accept",
  );
  await assertOwnEntry("hydration empty id", { ...foodEntry, hydrationGoogleHealthId: "" }, "reject");
  await assertOwnEntry("hydration stale without id", { ...foodEntry, hydrationGoogleHealthStale: true }, "reject");
  await assertOwnEntry(
    "hydration stale false",
    { ...foodEntry, hydrationGoogleHealthId: "gh-h1", hydrationGoogleHealthStale: false },
    "reject",
  );
});

test("soft delete: the owner clears the hydration sync state on a deleted entry, and changes nothing else", async () => {
  await seedHousehold(rulesTestEnv.env, alice);
  await seedEntry(alice, { deletedAt: Timestamp.fromMillis(1_700_000_000_000), hydrationGoogleHealthId: "gh-h1" });
  const doc = entryDoc(rulesTestEnv.env.authenticatedContext(alice));
  await assertSucceeds(doc.update({ hydrationGoogleHealthStale: true }));
  await assertFails(doc.update({ servings: 2 }));
  await assertSucceeds(doc.update({ hydrationGoogleHealthStale: deleteField(), hydrationGoogleHealthId: deleteField() }));
});

test("collection validation: estimated: true is accepted; false and other values are rejected", async () => {
  await assertOwnEntry("estimated quick entry", { ...quickEntry, estimated: true }, "accept");
  await assertOwnEntry("estimated false", { ...quickEntry, estimated: false }, "reject");
  await assertOwnEntry("estimated yes", { ...quickEntry, estimated: "yes" }, "reject");
});

test("collection validation: zero servings are rejected", async () => {
  await assertOwnEntry("zero servings", { ...foodEntry, servings: 0 }, "reject");
  await assertOwnEntry("infinite servings", { ...foodEntry, servings: Infinity }, "reject");
});

test("collection validation: an unknown mealType is rejected", async () => {
  await assertOwnEntry("brunch", { ...foodEntry, mealType: "brunch" }, "reject");
});

test("collection validation: a food source without foodId is rejected", async () => {
  await assertOwnEntry("no foodId", { ...foodEntry, source: { kind: "food" } }, "reject");
});

test("collection validation: an empty name and incomplete nutrition are rejected", async () => {
  await assertOwnEntry("empty name", { ...foodEntry, name: "" }, "reject");
  await assertOwnEntry("partial nutrition", { ...foodEntry, nutrition: { kcal: 1 } }, "reject");
});

test("access: another Member, a non-member and an anonymous caller cannot read or write a Member's entries", async () => {
  await seedHousehold(rulesTestEnv.env, alice);
  await seedMember(rulesTestEnv.env, bob);
  await seedEntry(alice);
  for (const context of [
    rulesTestEnv.env.authenticatedContext(bob),
    rulesTestEnv.env.authenticatedContext(mallory),
    rulesTestEnv.env.unauthenticatedContext(),
  ]) {
    await assertFails(entryDoc(context).get());
    await assertFails(entryDoc(context).set(foodEntry));
    await assertFails(entryDoc(context).update({ mealType: "dinner" }));
    await assertFails(context.firestore().collection(entriesOf(alice)).get());
  }
});

test("access: a signed-in non-Member cannot write under their own uid", async () => {
  await seedHousehold(rulesTestEnv.env, alice);
  await assertFails(entryDoc(rulesTestEnv.env.authenticatedContext(mallory), mallory).set(foodEntry));
});

test("update: the owner reads, edits and syncs their entry", async () => {
  await seedHousehold(rulesTestEnv.env, alice);
  await seedEntry(alice);
  const doc = entryDoc(rulesTestEnv.env.authenticatedContext(alice));
  await assertSucceeds(doc.get());
  await assertSucceeds(doc.update({ servings: 2, nutrition: twoServings, googleHealthId: "gh-1" }));
  await assertFails(doc.update({ servings: 0 }));
  await assertSucceeds(doc.update({ estimated: true }));
  await assertFails(doc.update({ estimated: false }));
});

test("update: the owner cannot rename an entry, but can resend its name unchanged", async () => {
  await seedHousehold(rulesTestEnv.env, alice);
  await seedEntry(alice);
  const doc = entryDoc(rulesTestEnv.env.authenticatedContext(alice));
  await assertFails(doc.update({ name: "Pizza" }));
  await assertSucceeds(doc.update({ name: "Schnitzel plate", mealType: "dinner" }));
});

test("update: the owner cannot add, change or remove an entry's mlPerServing, but can resend it unchanged", async () => {
  await seedHousehold(rulesTestEnv.env, alice);
  await seedEntry(alice, { mlPerServing: 330 });
  const doc = entryDoc(rulesTestEnv.env.authenticatedContext(alice));
  await assertFails(doc.update({ mlPerServing: 500 }));
  await assertFails(doc.update({ mlPerServing: deleteField() }));
  await assertSucceeds(doc.update({ mlPerServing: 330, mealType: "dinner" }));
});

test("update: the owner cannot add, change or remove an entry's gramsPerServing, but can resend it unchanged", async () => {
  await seedHousehold(rulesTestEnv.env, alice);
  await seedEntry(alice, { gramsPerServing: 120 });
  const doc = entryDoc(rulesTestEnv.env.authenticatedContext(alice));
  await assertFails(doc.update({ gramsPerServing: 500 }));
  await assertFails(doc.update({ gramsPerServing: deleteField() }));
  await assertSucceeds(doc.update({ gramsPerServing: 120, mealType: "dinner" }));
});

test("update: the owner cannot add gramsPerServing to an entry that has none", async () => {
  await seedHousehold(rulesTestEnv.env, alice);
  await seedEntry(alice);
  const doc = entryDoc(rulesTestEnv.env.authenticatedContext(alice));
  await assertFails(doc.update({ gramsPerServing: 120 }));
});

test("update: the owner cannot add mlPerServing to an entry that has none", async () => {
  await seedHousehold(rulesTestEnv.env, alice);
  await seedEntry(alice);
  const doc = entryDoc(rulesTestEnv.env.authenticatedContext(alice));
  await assertFails(doc.update({ mlPerServing: 330 }));
});

test("update: the owner cannot change an entry's per-serving nutrition, but can rescale it with servings", async () => {
  await seedHousehold(rulesTestEnv.env, alice);
  await seedEntry(alice);
  const doc = entryDoc(rulesTestEnv.env.authenticatedContext(alice));
  await assertFails(doc.update({ nutrition: { ...nutrition, kcal: 1 } }));
  await assertFails(doc.update({ "nutrition.kcal": 1 }));
  await assertFails(doc.update({ servings: 2 }));
  await assertFails(doc.update({ servings: 2, nutrition }));
  await assertFails(doc.update({ servings: 2, nutrition: { ...twoServings, kcal: 1400 } }));
  await assertSucceeds(doc.update({ servings: 2, nutrition: twoServings }));
});

test("update: the owner can resend an entry's nutrition unchanged, and change meal type and eaten-at", async () => {
  await seedHousehold(rulesTestEnv.env, alice);
  await seedEntry(alice);
  const doc = entryDoc(rulesTestEnv.env.authenticatedContext(alice));
  await assertSucceeds(doc.update({ nutrition, mealType: "dinner" }));
  await assertSucceeds(doc.update({ eatenAt: new Date(1_700_000_100_000) }));
});

test("update: a rescaled entry's per-serving nutrition may differ by rounding only", async () => {
  await seedHousehold(rulesTestEnv.env, alice);
  await seedEntry(alice);
  const doc = entryDoc(rulesTestEnv.env.authenticatedContext(alice));
  await assertSucceeds(doc.update({ servings: 2, nutrition: { ...twoServings, kcal: 1300.01 } }));
  await assertFails(doc.update({ servings: 2, nutrition: { ...twoServings, kcal: 1302 } }));
});

test("update: a servings edit to a whole number with whole-number totals is accepted", async () => {
  await seedHousehold(rulesTestEnv.env, alice);
  await seedEntry(alice);
  const doc = entryDoc(rulesTestEnv.env.authenticatedContext(alice));
  await assertFails(doc.update({ servings: 3, nutrition: { kcal: 1951, proteinG: 90, carbsG: 210, fatG: 75 } }));
  await assertSucceeds(doc.update({ servings: 3, nutrition: { kcal: 1950, proteinG: 90, carbsG: 210, fatG: 75 } }));
});

test("soft delete: the owner soft-deletes and restores an entry", async () => {
  await seedHousehold(rulesTestEnv.env, alice);
  await seedEntry(alice);
  const doc = entryDoc(rulesTestEnv.env.authenticatedContext(alice));
  await assertFails(doc.update({ deletedAt: Timestamp.fromMillis(0) }));
  await assertSucceeds(doc.update({ deletedAt: serverTimestamp() }));
  await assertSucceeds(doc.set(foodEntry));
});

// The update cases use bare assertSucceeds/assertFails rather than assertFixture: the drift guard
// checks one document against zod, and zod cannot see an old-to-new transition.
test("soft delete: the owner sets and clears the Google Health sync state on a deleted entry, and changes nothing else", async () => {
  await seedHousehold(rulesTestEnv.env, alice);
  const deletedAt = Timestamp.fromMillis(1_700_000_000_000);
  await seedEntry(alice, { deletedAt, googleHealthId: "gh-1" });
  const doc = entryDoc(rulesTestEnv.env.authenticatedContext(alice));
  await assertSucceeds(doc.update({ googleHealthStale: true }));
  await assertSucceeds(doc.update({ googleHealthStale: deleteField() }));
  await assertFails(doc.update({ servings: 2 }));
  await assertFails(doc.update({ name: "Pizza" }));
  await assertFails(doc.update({ googleHealthId: "gh-2", servings: 2 }));
  await assertSucceeds(doc.update({ googleHealthId: deleteField() }));
});

test("soft delete: the owner sets googleHealthId on a deleted entry that has none", async () => {
  await seedHousehold(rulesTestEnv.env, alice);
  await seedEntry(alice, { deletedAt: Timestamp.fromMillis(1_700_000_000_000) });
  const doc = entryDoc(rulesTestEnv.env.authenticatedContext(alice));
  await assertSucceeds(doc.update({ googleHealthId: "gh-1" }));
  await assertSucceeds(doc.update({ googleHealthId: "gh-2" }));
});

test("soft delete: another Member cannot change the sync state of a deleted entry", async () => {
  await seedHousehold(rulesTestEnv.env, alice);
  await seedMember(rulesTestEnv.env, bob);
  await seedEntry(alice, { deletedAt: Timestamp.fromMillis(1_700_000_000_000), googleHealthId: "gh-1" });
  const asBob = entryDoc(rulesTestEnv.env.authenticatedContext(bob));
  await assertFails(asBob.update({ googleHealthId: deleteField() }));
  await assertFails(asBob.update({ googleHealthStale: true }));
});

test("soft delete: creating an already soft-deleted entry is denied", async () => {
  await seedHousehold(rulesTestEnv.env, alice);
  await assertFails(entryDoc(rulesTestEnv.env.authenticatedContext(alice)).set({ ...foodEntry, deletedAt: serverTimestamp() }));
});

test("hard delete: the owner cannot delete a live or soft-deleted entry", async () => {
  await seedHousehold(rulesTestEnv.env, alice);
  await seedEntry(alice);
  await assertFails(entryDoc(rulesTestEnv.env.authenticatedContext(alice)).delete());
  await seedEntry(alice, { deletedAt: Timestamp.fromMillis(1_700_000_000_000) });
  await assertFails(entryDoc(rulesTestEnv.env.authenticatedContext(alice)).delete());
});

test("collection validation: an infinite nutrition macro is rejected", async () => {
  for (const key of Object.keys(nutrition)) {
    await assertOwnEntry(`infinite ${key}`, { ...foodEntry, nutrition: { ...nutrition, [key]: Infinity } }, "reject");
  }
});

test("collection validation: the largest finite servings are accepted", async () => {
  await assertOwnEntry("max servings", { ...foodEntry, servings: Number.MAX_VALUE }, "accept");
});

test("collection validation: gramsPerServing, where present, must be a positive number", async () => {
  await assertOwnEntry("weighed entry", { ...foodEntry, gramsPerServing: 120 }, "accept");
  for (const [name, value] of [["zero", 0], ["negative", -1], ["string", "120"], ["infinity", Infinity]] as const) {
    await assertOwnEntry(`gramsPerServing ${name}`, { ...foodEntry, gramsPerServing: value }, "reject");
  }
});

test("collection validation: mlPerServing, where present, must be a positive number", async () => {
  await assertOwnEntry("drink entry", { ...foodEntry, mlPerServing: 330 }, "accept");
  for (const [name, value] of [["zero", 0], ["negative", -1], ["string", "330"], ["infinity", Infinity]] as const) {
    await assertOwnEntry(`mlPerServing ${name}`, { ...foodEntry, mlPerServing: value }, "reject");
  }
});

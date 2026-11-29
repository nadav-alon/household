import { test } from "node:test";
import assert from "node:assert/strict";
import { getAuth } from "firebase/auth";
import { doc, getDoc, type Firestore } from "firebase/firestore";
import { ZodError } from "zod";
import { createAisle, renameAisle, restoreAisle, softDeleteAisle } from "../../src/client/index.ts";
import { AISLE_NAMES_COLLECTION, AISLES_COLLECTION, aisleId, aisleNameKey } from "../../src/catalogue/aisle.ts";
import { email } from "../../src/core/email.ts";
import { uid } from "../../src/core/uid.ts";
import { signedInClient } from "./mcp-client.ts";
import { seedHousehold, seedMember, seedAisle } from "./seed.ts";
import { setupRulesTestEnv } from "./test-env.ts";

const rulesTestEnv = setupRulesTestEnv();

/** Runs `body` as a signed-in Member, then tears the app down. */
async function asMember(body: (db: Firestore) => Promise<void>): Promise<void> {
  await seedHousehold(rulesTestEnv.env, uid("alice"));
  const { db, close } = await signedInClient(email("member@example.com"));
  try {
    await seedMember(rulesTestEnv.env, uid(getAuth(db.app).currentUser?.uid ?? ""));
    await body(db);
  } finally {
    await close();
  }
}

const exists = async (db: Firestore, path: string) => (await getDoc(doc(db, path))).exists();

test("createAisle writes the Aisle and the reservation on its name", async () => {
  await asMember(async (db) => {
    const id = await createAisle(db, "Dairy");
    assert.equal((await getDoc(doc(db, AISLES_COLLECTION, id))).data()?.name, "Dairy");
    assert.equal((await getDoc(doc(db, AISLE_NAMES_COLLECTION, aisleNameKey("Dairy")))).data()?.aisleId, id);
  });
});

test("createAisle of a name a live Aisle holds, ignoring case and spaces, is refused by the rules", async () => {
  await asMember(async (db) => {
    await createAisle(db, "Dairy");
    await assert.rejects(createAisle(db, "  dAIRY "), { code: "permission-denied" });
  });
});

test("createAisle refuses a blank name before sending anything", async () => {
  await asMember(async (db) => {
    await assert.rejects(createAisle(db, "   "), ZodError);
  });
});

test("renameAisle moves the reservation to the new name", async () => {
  await asMember(async (db) => {
    await seedAisle(rulesTestEnv.env, aisleId("dairy"), "Dairy");
    await renameAisle(db, aisleId("dairy"), "Chilled");
    assert.equal((await getDoc(doc(db, AISLES_COLLECTION, "dairy"))).data()?.name, "Chilled");
    assert.equal(await exists(db, `${AISLE_NAMES_COLLECTION}/${aisleNameKey("Dairy")}`), false);
    assert.equal((await getDoc(doc(db, AISLE_NAMES_COLLECTION, aisleNameKey("Chilled")))).data()?.aisleId, "dairy");
  });
});

test("renameAisle to a name that differs only in case keeps the reservation", async () => {
  await asMember(async (db) => {
    await seedAisle(rulesTestEnv.env, aisleId("dairy"), "Dairy");
    await renameAisle(db, aisleId("dairy"), " DAIRY ");
    assert.equal((await getDoc(doc(db, AISLES_COLLECTION, "dairy"))).data()?.name, " DAIRY ");
    assert.equal((await getDoc(doc(db, AISLE_NAMES_COLLECTION, "dairy"))).data()?.aisleId, "dairy");
  });
});

test("renameAisle to a name another live Aisle holds is refused by the rules", async () => {
  await asMember(async (db) => {
    await seedAisle(rulesTestEnv.env, aisleId("dairy"), "Dairy");
    await seedAisle(rulesTestEnv.env, aisleId("frozen"), "Frozen");
    await assert.rejects(renameAisle(db, aisleId("frozen"), "dairy"), { code: "permission-denied" });
  });
});

test("renameAisle of a missing or soft-deleted Aisle throws", async () => {
  await asMember(async (db) => {
    await seedAisle(rulesTestEnv.env, aisleId("dairy"), "Dairy", { deleted: true });
    await assert.rejects(renameAisle(db, aisleId("dairy"), "Chilled"), /soft-deleted/);
    await assert.rejects(renameAisle(db, aisleId("nope"), "Chilled"), /No Aisle/);
  });
});

test("softDeleteAisle stamps deletedAt, releases the reservation and frees the name", async () => {
  await asMember(async (db) => {
    await seedAisle(rulesTestEnv.env, aisleId("dairy"), "Dairy");
    await softDeleteAisle(db, aisleId("dairy"));
    assert.notEqual((await getDoc(doc(db, AISLES_COLLECTION, "dairy"))).data()?.deletedAt, undefined);
    assert.equal(await exists(db, `${AISLE_NAMES_COLLECTION}/dairy`), false);
    await createAisle(db, "Dairy");
    await assert.rejects(softDeleteAisle(db, aisleId("dairy")), /soft-deleted/);
  });
});

test("restoreAisle clears deletedAt and takes the reservation again", async () => {
  await asMember(async (db) => {
    await seedAisle(rulesTestEnv.env, aisleId("dairy"), "Dairy", { deleted: true });
    await restoreAisle(db, aisleId("dairy"));
    assert.equal((await getDoc(doc(db, AISLES_COLLECTION, "dairy"))).data()?.deletedAt, undefined);
    assert.equal((await getDoc(doc(db, AISLE_NAMES_COLLECTION, "dairy"))).data()?.aisleId, "dairy");
    await assert.rejects(restoreAisle(db, aisleId("dairy")), /not soft-deleted/);
  });
});

test("restoreAisle of an Aisle whose name a live Aisle took meanwhile is refused by the rules", async () => {
  await asMember(async (db) => {
    await seedAisle(rulesTestEnv.env, aisleId("dairy"), "Dairy", { deleted: true });
    await seedAisle(rulesTestEnv.env, aisleId("dairy2"), "dairy");
    await assert.rejects(restoreAisle(db, aisleId("dairy")), { code: "permission-denied" });
  });
});

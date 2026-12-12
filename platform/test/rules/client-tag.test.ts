import { test } from "node:test";
import assert from "node:assert/strict";
import { getAuth } from "firebase/auth";
import { doc, getDoc, type Firestore } from "firebase/firestore";
import { ZodError } from "zod";
import { createTag, renameTag, restoreTag, softDeleteTag } from "../../src/client/index.ts";
import { TAG_NAMES_COLLECTION, TAGS_COLLECTION, tagId, tagNameKey } from "../../src/catalogue/tag.ts";
import { email } from "../../src/core/email.ts";
import { uid } from "../../src/core/uid.ts";
import { signedInClient } from "./mcp-client.ts";
import { seedHousehold, seedMember, seedTag } from "./seed.ts";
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

test("createTag writes the Tag and the reservation on its name", async () => {
  await asMember(async (db) => {
    const id = await createTag(db, "Vegan");
    assert.equal((await getDoc(doc(db, TAGS_COLLECTION, id))).data()?.name, "Vegan");
    assert.equal((await getDoc(doc(db, TAG_NAMES_COLLECTION, tagNameKey("Vegan")))).data()?.tagId, id);
  });
});

test("createTag of a name a live Tag holds, ignoring case and spaces, is refused by the rules", async () => {
  await asMember(async (db) => {
    await createTag(db, "Vegan");
    await assert.rejects(createTag(db, "  vEGAN "), { code: "permission-denied" });
  });
});

test("createTag refuses a blank name before sending anything", async () => {
  await asMember(async (db) => {
    await assert.rejects(createTag(db, "   "), ZodError);
  });
});

test("renameTag moves the reservation to the new name", async () => {
  await asMember(async (db) => {
    await seedTag(rulesTestEnv.env, tagId("vegan"), "Vegan");
    await renameTag(db, tagId("vegan"), "Plant based");
    assert.equal((await getDoc(doc(db, TAGS_COLLECTION, "vegan"))).data()?.name, "Plant based");
    assert.equal(await exists(db, `${TAG_NAMES_COLLECTION}/${tagNameKey("Vegan")}`), false);
    assert.equal((await getDoc(doc(db, TAG_NAMES_COLLECTION, tagNameKey("Plant based")))).data()?.tagId, "vegan");
  });
});

test("renameTag to a name that differs only in case keeps the reservation", async () => {
  await asMember(async (db) => {
    await seedTag(rulesTestEnv.env, tagId("vegan"), "Vegan");
    await renameTag(db, tagId("vegan"), " VEGAN ");
    assert.equal((await getDoc(doc(db, TAGS_COLLECTION, "vegan"))).data()?.name, " VEGAN ");
    assert.equal((await getDoc(doc(db, TAG_NAMES_COLLECTION, "vegan"))).data()?.tagId, "vegan");
  });
});

test("renameTag to a name another live Tag holds is refused by the rules", async () => {
  await asMember(async (db) => {
    await seedTag(rulesTestEnv.env, tagId("vegan"), "Vegan");
    await seedTag(rulesTestEnv.env, tagId("bulk"), "Bulk");
    await assert.rejects(renameTag(db, tagId("bulk"), "vegan"), { code: "permission-denied" });
  });
});

test("renameTag of a missing or soft-deleted Tag throws", async () => {
  await asMember(async (db) => {
    await seedTag(rulesTestEnv.env, tagId("vegan"), "Vegan", { deleted: true });
    await assert.rejects(renameTag(db, tagId("vegan"), "Plant based"), /soft-deleted/);
    await assert.rejects(renameTag(db, tagId("nope"), "Plant based"), /No Tag/);
  });
});

test("softDeleteTag stamps deletedAt, releases the reservation and frees the name", async () => {
  await asMember(async (db) => {
    await seedTag(rulesTestEnv.env, tagId("vegan"), "Vegan");
    await softDeleteTag(db, tagId("vegan"));
    assert.notEqual((await getDoc(doc(db, TAGS_COLLECTION, "vegan"))).data()?.deletedAt, undefined);
    assert.equal(await exists(db, `${TAG_NAMES_COLLECTION}/vegan`), false);
    await createTag(db, "Vegan");
    await assert.rejects(softDeleteTag(db, tagId("vegan")), /soft-deleted/);
  });
});

test("restoreTag clears deletedAt and takes the reservation again", async () => {
  await asMember(async (db) => {
    await seedTag(rulesTestEnv.env, tagId("vegan"), "Vegan", { deleted: true });
    await restoreTag(db, tagId("vegan"));
    assert.equal((await getDoc(doc(db, TAGS_COLLECTION, "vegan"))).data()?.deletedAt, undefined);
    assert.equal((await getDoc(doc(db, TAG_NAMES_COLLECTION, "vegan"))).data()?.tagId, "vegan");
    await assert.rejects(restoreTag(db, tagId("vegan")), /not soft-deleted/);
  });
});

test("restoreTag of a Tag whose name a live Tag took meanwhile is refused by the rules", async () => {
  await asMember(async (db) => {
    await seedTag(rulesTestEnv.env, tagId("vegan"), "Vegan", { deleted: true });
    await seedTag(rulesTestEnv.env, tagId("vegan2"), "vegan");
    await assert.rejects(restoreTag(db, tagId("vegan")), { code: "permission-denied" });
  });
});

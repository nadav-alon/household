import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Timestamp, type Firestore } from "firebase-admin/firestore";
import { exportHousehold } from "../../scripts/export/export-household.ts";
import { RestoreTargetNotEmptyError, restoreHousehold } from "../../scripts/restore/restore-household.ts";
import { setupRulesTestEnv, withAdminDb } from "./test-env.ts";

const ref = setupRulesTestEnv();

const stamp = new Timestamp(1_700_000_000, 5_000);

async function seed(db: Firestore): Promise<void> {
  await db.doc("shops/pharmacy").set({ name: "Pharmacy", referenceCount: 1, nan: NaN });
  await db.doc("members/uid-1").set({ email: "a@example.com", addedAt: stamp });
  await db.doc("categories/c1").set({ name: "Meds", defaultShop: db.doc("shops/pharmacy"), tags: ["a", { b: 1 }] });
  await db.doc("state/milk/history/h1").set({ at: stamp });
  await db.doc("ghost/parent/kids/k1").set({ n: 1 });
}

/** Every document under the target, by path, as the Admin SDK returns it. */
async function snapshotAll(db: Firestore): Promise<Record<string, unknown>> {
  const out: Record<string, unknown> = {};
  for (const doc of (await db.collectionGroup("history").get()).docs) out[doc.ref.path] = doc.data();
  for (const name of ["shops", "members", "categories", "ghost"]) {
    for (const doc of (await db.collection(name).get()).docs) out[doc.ref.path] = doc.data();
  }
  for (const doc of (await db.collectionGroup("kids").get()).docs) out[doc.ref.path] = doc.data();
  return out;
}

async function inTempDir(use: (dir: string) => Promise<void>): Promise<void> {
  const dir = await mkdtemp(join(tmpdir(), "restore-"));
  try {
    await use(dir);
  } finally {
    await rm(dir, { recursive: true });
  }
}

test("export, wipe, restore leaves every document equal to the original", async () => {
  await inTempDir(async (dir) => {
    await withAdminDb(async (db) => {
      await seed(db);
      const before = await snapshotAll(db);
      await exportHousehold(db, dir);

      await ref.env.clearFirestore();
      assert.deepEqual(await db.listCollections(), []);

      await restoreHousehold(db, dir, { overwrite: false });
      assert.deepEqual(await snapshotAll(db), before);
    });
  });
});

test("restore refuses a non-empty target, writing nothing, unless told to overwrite", async () => {
  await inTempDir(async (dir) => {
    await withAdminDb(async (db) => {
      await seed(db);
      await exportHousehold(db, dir);
      await db.doc("shops/pharmacy").update({ name: "Changed" });
      await db.doc("shops/extra").set({ name: "Extra" });

      await assert.rejects(restoreHousehold(db, dir, { overwrite: false }), RestoreTargetNotEmptyError);
      assert.equal((await db.doc("shops/pharmacy").get()).get("name"), "Changed");

      await restoreHousehold(db, dir, { overwrite: true });
      assert.equal((await db.doc("shops/pharmacy").get()).get("name"), "Pharmacy");
      assert.ok((await db.doc("shops/extra").get()).exists);
    });
  });
});

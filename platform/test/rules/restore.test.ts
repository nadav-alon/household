import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Timestamp, type CollectionReference, type Firestore } from "firebase-admin/firestore";
import { exportHousehold } from "../../scripts/export/export-household.ts";
import { restoreInDir } from "../../scripts/restore/restore-in-dir.ts";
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

/** Every document under the target, by path, as the Admin SDK returns it, found by walking every collection. */
async function snapshotAll(db: Firestore): Promise<Record<string, unknown>> {
  const out: Record<string, unknown> = {};
  async function walk(collection: CollectionReference): Promise<void> {
    for (const ref of await collection.listDocuments()) {
      const snapshot = await ref.get();
      if (snapshot.exists) out[ref.path] = snapshot.data();
      for (const sub of await ref.listCollections()) await walk(sub);
    }
  }
  for (const collection of await db.listCollections()) await walk(collection);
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

      await restoreHousehold(db, restoreInDir(dir), { overwrite: false });
      assert.deepEqual(await snapshotAll(db), before);

      await inTempDir(async (after) => {
        await exportHousehold(db, after);
        assert.deepEqual(await readdir(after), await readdir(dir));
        for (const name of await readdir(dir)) {
          assert.equal(await readFile(join(after, name), "utf8"), await readFile(join(dir, name), "utf8"));
        }
      });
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

      await assert.rejects(restoreHousehold(db, restoreInDir(dir), { overwrite: false }), RestoreTargetNotEmptyError);
      assert.equal((await db.doc("shops/pharmacy").get()).get("name"), "Changed");

      await restoreHousehold(db, restoreInDir(dir), { overwrite: true });
      assert.equal((await db.doc("shops/pharmacy").get()).get("name"), "Pharmacy");
      assert.ok((await db.doc("shops/extra").get()).exists);
    });
  });
});

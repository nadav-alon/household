import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { initializeApp, deleteApp } from "firebase-admin/app";
import { getFirestore, Timestamp } from "firebase-admin/firestore";
import { decodeValue } from "../../scripts/export/encode.ts";
import { exportFileName, exportHousehold, type ExportedDoc } from "../../scripts/export/export-household.ts";
import { setupRulesTestEnv } from "./test-env.ts";

setupRulesTestEnv();

async function withDb<T>(use: (db: ReturnType<typeof getFirestore>) => Promise<T>): Promise<T> {
  const app = initializeApp({ projectId: process.env.GCLOUD_PROJECT }, `export-${Date.now()}`);
  try {
    return await use(getFirestore(app));
  } finally {
    await deleteApp(app);
  }
}

test("exports every document of every collection and subcollection, timestamps and references intact", async () => {
  const dir = await mkdtemp(join(tmpdir(), "export-"));
  try {
    const stamp = new Timestamp(1_700_000_000, 5_000);
    await withDb(async (db) => {
      await db.doc("shops/pharmacy").set({ name: "Pharmacy", referenceCount: 1 });
      await db.doc("shops/grocery").set({ name: "Grocery", referenceCount: 0 });
      await db.doc("members/uid-1").set({ email: "a@example.com", addedAt: stamp });
      await db.doc("categories/c1").set({ name: "Meds", defaultShop: db.doc("shops/pharmacy") });
      await db.doc("state/milk/history/h1").set({ at: stamp });
      await db.doc("state/milk/history/h2").set({ at: stamp });
      await db.doc("ghost/parent/kids/k1").set({ n: 1 });

      const written = await exportHousehold(db, dir);
      assert.deepEqual([...written].sort(), [
        "categories", "ghost", "ghost/parent/kids", "members", "shops", "state", "state/milk/history",
      ]);

      const read = async (path: string) =>
        JSON.parse(await readFile(join(dir, exportFileName(path)), "utf8")) as ExportedDoc[];
      assert.deepEqual((await read("shops")).map((d) => d.id).sort(), ["grocery", "pharmacy"]);
      assert.deepEqual((await read("state/milk/history")).map((d) => d.id).sort(), ["h1", "h2"]);
      assert.deepEqual((await read("ghost/parent/kids")).map((d) => d.id), ["k1"]);
      assert.deepEqual(await read("state"), []);

      const member = decodeValue(db, (await read("members"))[0]?.data) as { addedAt: Timestamp };
      assert.ok(member.addedAt.isEqual(stamp));
      const category = decodeValue(db, (await read("categories"))[0]?.data) as {
        defaultShop: ReturnType<typeof db.doc>;
      };
      assert.equal(category.defaultShop.path, "shops/pharmacy");
    });
    assert.equal((await readdir(dir)).length, 7);
  } finally {
    await rm(dir, { recursive: true });
  }
});

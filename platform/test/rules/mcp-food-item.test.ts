import { test } from "node:test";
import assert from "node:assert/strict";
import { doc, getDoc, Timestamp, type Firestore } from "firebase/firestore";
import { withEmulatorWriter } from "../../src/local/admin-writer.ts";
import { callMcpTool, seedLocalHousehold, signedInClient } from "./mcp-client.ts";

const perServing = { kcal: 200, proteinG: 25, carbsG: 10, fatG: 5 };

/** Seeds two live Items, a soft-deleted Item and three Foods into the owner-with-items Household. */
async function seed(): Promise<void> {
  await withEmulatorWriter(
    async (writer) => {
      await writer.set("items/protein-drink", { name: "Protein drink", state: "enough" });
      await writer.set("items/gone", { name: "Gone", state: "enough", deletedAt: Timestamp.now() });
      await writer.set("foods/yotvata", { name: "Yotvata PRO", perServing });
      await writer.set("foods/other", { name: "Other drink", perServing });
      await writer.set("foods/old", { name: "Old", perServing, itemId: "protein-drink", deletedAt: Timestamp.now() });
    },
    { projectId: process.env.GCLOUD_PROJECT!, host: process.env.FIRESTORE_EMULATOR_HOST! },
  );
}

async function itemIdOf(db: Firestore, id: string): Promise<unknown> {
  return (await getDoc(doc(db, "foods", id))).data()?.itemId;
}

test("set_food_item links a live Food to a live Item, list_foods shows it, and omitting itemId clears it", async () => {
  await seedLocalHousehold("owner-with-items");
  const { db, close } = await signedInClient("owner@example.com");
  try {
    await seed();

    const linked = await callMcpTool(db, "set_food_item", { foodId: "yotvata", itemId: "protein-drink" });
    assert.equal(linked.isError, undefined);
    const listed = await callMcpTool(db, "list_foods");
    const foods = JSON.parse((listed.content as { text: string }[])[0]?.text ?? "[]") as Record<string, unknown>[];
    assert.equal(foods.find((f) => f.id === "yotvata")?.itemId, "protein-drink");
    assert.equal((await getDoc(doc(db, "foods", "yotvata"))).data()?.name, "Yotvata PRO");

    const again = await callMcpTool(db, "set_food_item", { foodId: "yotvata", itemId: "protein-drink" });
    assert.equal(again.isError, undefined, "linking a Food to its own Item again is fine");

    await callMcpTool(db, "set_food_item", { foodId: "yotvata" });
    assert.equal(await itemIdOf(db, "yotvata"), undefined);
  } finally {
    await close();
  }
});

test("set_food_item refuses an Item that is not live, a Food that is not live and an Item another Food has, and changes nothing", async () => {
  await seedLocalHousehold("owner-with-items");
  const { db, close } = await signedInClient("owner@example.com");
  try {
    await seed();
    await callMcpTool(db, "set_food_item", { foodId: "yotvata", itemId: "protein-drink" });

    const refusals: Record<string, unknown>[] = [
      { foodId: "other", itemId: "gone" },
      { foodId: "other", itemId: "no-such-item" },
      { foodId: "other", itemId: "" },
      { foodId: "no-such-food", itemId: "protein-drink" },
      { foodId: "old", itemId: "dishSoap" },
      { foodId: "other", itemId: "protein-drink" },
    ];
    for (const args of refusals) {
      assert.equal((await callMcpTool(db, "set_food_item", args)).isError, true, JSON.stringify(args));
    }
    assert.equal(await itemIdOf(db, "other"), undefined);
    assert.equal(await itemIdOf(db, "old"), "protein-drink");
    assert.equal(await itemIdOf(db, "yotvata"), "protein-drink");
  } finally {
    await close();
  }
});

test("a soft-deleted Food does not hold its Item, and add_food takes no itemId", async () => {
  await seedLocalHousehold("owner-with-items");
  const { db, close } = await signedInClient("owner@example.com");
  try {
    await seed();

    const taken = await callMcpTool(db, "set_food_item", { foodId: "other", itemId: "protein-drink" });
    assert.equal(taken.isError, undefined);

    const added = await callMcpTool(db, "add_food", { name: "Sneaky", perServing, itemId: "protein-drink" });
    assert.equal(added.isError, true);
  } finally {
    await close();
  }
});

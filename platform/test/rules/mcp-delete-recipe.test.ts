import { test } from "node:test";
import assert from "node:assert/strict";
import { doc, getDoc, type Firestore } from "firebase/firestore";
import { RECIPES_COLLECTION } from "../../src/recipes/recipe.ts";
import { readRecipes } from "../../src/mcp/household-reader.ts";
import { connectedMcpClient, seedLocalHousehold, signedInClient } from "./mcp-client.ts";

/** Calls `delete_recipe` through an MCP client on a server over `db`; returns the raw result. */
async function callDeleteRecipe(db: Firestore, args: Record<string, unknown>) {
  const { client, close } = await connectedMcpClient(db);
  try {
    return await client.callTool({ name: "delete_recipe", arguments: args });
  } finally {
    await close();
  }
}

test("delete_recipe soft-deletes a live Recipe, returns its id and leaves it out of list_recipes", async () => {
  await seedLocalHousehold("owner-with-recipes");
  const { db, close } = await signedInClient("owner@example.com");
  try {
    const result = await callDeleteRecipe(db, { recipeId: "pancakes" });

    assert.notEqual(result.isError, true);
    assert.deepEqual(result.content, [{ type: "text", text: JSON.stringify({ id: "pancakes" }, null, 2) }]);
    const stored = (await getDoc(doc(db, RECIPES_COLLECTION, "pancakes"))).data();
    assert.ok(stored, "the Recipe is not hard-deleted");
    assert.notEqual(stored.deletedAt, undefined);
    assert.ok(!(await readRecipes(db)).some((recipe) => recipe.id === "pancakes"));
  } finally {
    await close();
  }
});

for (const [label, id] of [
  ["an unknown Recipe", "no-such-recipe"],
  ["an already soft-deleted Recipe", "retired-stew"],
] as const) {
  test(`delete_recipe refuses ${label} with an error result, and writes nothing`, async () => {
    await seedLocalHousehold("owner-with-recipes");
    const { db, close } = await signedInClient("owner@example.com");
    try {
      const before = (await getDoc(doc(db, RECIPES_COLLECTION, id))).data();

      const result = await callDeleteRecipe(db, { recipeId: id });

      assert.equal(result.isError, true);
      assert.deepEqual((await getDoc(doc(db, RECIPES_COLLECTION, id))).data(), before);
    } finally {
      await close();
    }
  });
}

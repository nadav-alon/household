import { test } from "node:test";
import assert from "node:assert/strict";
import { doc, getDoc } from "firebase/firestore";
import { RECIPES_COLLECTION } from "../../src/recipes/recipe.ts";
import { readRecipes } from "../../src/mcp/household-reader.ts";
import { callMcpTool, seedLocalHousehold, signedInClient } from "./mcp-client.ts";

const perServing = { kcal: 320, proteinG: 9, carbsG: 41, fatG: 13 };

test("set_recipe_nutrition sets a live Recipe's Nutrition with its kind, replaces it, and clears it when left out", async () => {
  await seedLocalHousehold("owner-with-recipes");
  const { db, close } = await signedInClient("owner@example.com");
  try {
    const before = (await getDoc(doc(db, RECIPES_COLLECTION, "pancakes"))).data();

    const set = await callMcpTool(db, "set_recipe_nutrition", {
      recipeId: "pancakes",
      nutrition: { perServing, kind: "source" },
    });
    assert.notEqual(set.isError, true);
    assert.deepEqual(set.content, [{ type: "text", text: JSON.stringify({ id: "pancakes" }, null, 2) }]);
    const listed = (await readRecipes(db)).find((recipe) => recipe.id === "pancakes");
    assert.deepEqual(listed?.nutrition, { perServing, kind: "source" });
    assert.equal(listed?.title, before?.title, "its other fields are kept");

    await callMcpTool(db, "set_recipe_nutrition", { recipeId: "pancakes", nutrition: { perServing, kind: "estimate" } });
    assert.equal((await getDoc(doc(db, RECIPES_COLLECTION, "pancakes"))).data()?.nutrition.kind, "estimate");

    const cleared = await callMcpTool(db, "set_recipe_nutrition", { recipeId: "pancakes" });
    assert.notEqual(cleared.isError, true);
    assert.equal((await getDoc(doc(db, RECIPES_COLLECTION, "pancakes"))).data()?.nutrition, undefined);
  } finally {
    await close();
  }
});

for (const [label, args] of [
  ["an unknown Recipe", { recipeId: "no-such-recipe", nutrition: { perServing, kind: "source" } }],
  ["a soft-deleted Recipe", { recipeId: "retired-stew", nutrition: { perServing, kind: "source" } }],
  ["Nutrition without a kind", { recipeId: "pancakes", nutrition: { perServing } }],
  ["an unknown kind", { recipeId: "pancakes", nutrition: { perServing, kind: "guess" } }],
  ["negative Nutrition", { recipeId: "pancakes", nutrition: { perServing: { ...perServing, kcal: -1 }, kind: "source" } }],
] as const) {
  test(`set_recipe_nutrition refuses ${label} with an error result, and writes nothing`, async () => {
    await seedLocalHousehold("owner-with-recipes");
    const { db, close } = await signedInClient("owner@example.com");
    try {
      const id = args.recipeId;
      const before = (await getDoc(doc(db, RECIPES_COLLECTION, id))).data();

      const result = await callMcpTool(db, "set_recipe_nutrition", args);

      assert.equal(result.isError, true);
      assert.deepEqual((await getDoc(doc(db, RECIPES_COLLECTION, id))).data(), before);
    } finally {
      await close();
    }
  });
}

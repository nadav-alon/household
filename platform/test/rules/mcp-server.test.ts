import { test } from "node:test";
import assert from "node:assert/strict";
import { getAuth } from "firebase/auth";
import { collection, doc, getDoc, getDocs, Timestamp, type Firestore } from "firebase/firestore";
import { guessMealType } from "../../src/nutrition/meal-type.ts";
import { NUTRITION_LOGS_COLLECTION } from "../../src/nutrition/log-entry.ts";
import { withEmulatorWriter } from "../../src/local/admin-writer.ts";
import type { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { connectedMcpClient, seedLocalHousehold, signedInClient } from "./mcp-client.ts";

/** The Nutrition the set_food_nutrition tests write. */
const NEW_PER_SERVING = { kcal: 500, proteinG: 40, carbsG: 50, fatG: 10 };

/** Calls `tool` on a server over the signed-in Member's Firestore and parses its one JSON block. */
async function callTool(
  email: string,
  tool: string,
  args?: Record<string, unknown>,
): Promise<{ isError: boolean; json: unknown }> {
  const { db, close } = await signedInClient(email);
  const { client, close: closeMcp } = await connectedMcpClient(db);
  try {
    const result = await client.callTool({ name: tool, arguments: args });
    const [block] = result.content as { type: string; text: string }[];
    const isError = result.isError === true;
    return { isError, json: !isError && block?.type === "text" ? JSON.parse(block.text) : undefined };
  } finally {
    await closeMcp();
    await close();
  }
}

/** Runs `body` with an MCP client over the signed-in Member's Firestore, then closes both. */
async function withMcp<T>(
  email: string,
  body: (client: Client, db: Firestore) => Promise<T>,
): Promise<T> {
  const { db, close } = await signedInClient(email);
  const { client, close: closeMcp } = await connectedMcpClient(db);
  try {
    return await body(client, db);
  } finally {
    await closeMcp();
    await close();
  }
}

/** Adds a drink Food of 330 ml per serving through add_food and returns its id. */
async function addDrink(client: Client): Promise<string> {
  const result = await client.callTool({
    name: "add_food",
    arguments: { name: "Test drink", perServing: NEW_PER_SERVING, mlPerServing: 330 },
  });
  return (JSON.parse((result.content as { text: string }[])[0]?.text ?? "{}") as { id: string }).id;
}

test("the server lists the four read tools, read only, and the ten write tools, which are not", async () => {
  const { db, close } = await signedInClient("owner@example.com");
  const { client, close: closeMcp } = await connectedMcpClient(db);
  try {
    const { tools } = await client.listTools();
    assert.deepEqual(tools.map((tool) => tool.name).sort(), [
      "add_catalogue_item",
      "add_food",
      "add_recipe",
      "delete_recipe",
      "list_categories",
      "list_foods",
      "list_items",
      "list_recipes",
      "log_food",
      "set_food_item",
      "set_food_nutrition",
      "set_ingredient_link",
      "set_item_state",
      "set_recipe_nutrition",
    ]);
    for (const tool of tools) {
      assert.equal(tool.annotations?.readOnlyHint, tool.name.startsWith("list_"), tool.name);
    }
  } finally {
    await closeMcp();
    await close();
  }
});

test("list_items and list_recipes return the raw live records as JSON", async () => {
  await seedLocalHousehold("owner-with-recipes");

  const items = await callTool("owner@example.com", "list_items");
  const recipes = await callTool("owner@example.com", "list_recipes");

  assert.equal(items.isError, false);
  assert.deepEqual(
    (items.json as { id: string }[]).map((item) => item.id).sort(),
    ["butter", "eggs", "flour", "milk", "sugar", "tomatoes"],
  );
  const shortbread = (recipes.json as { id: string; ingredients: { item: { state: string } }[] }[]).find(
    (recipe) => recipe.id === "shortbread",
  );
  assert.equal(shortbread?.ingredients[1]?.item.state, "running low");
});

test("list_categories returns every live Category with its id, name and default Shop, and leaves out a soft-deleted one", async () => {
  await seedLocalHousehold("owner-with-recipes");
  await withEmulatorWriter(
    (writer) =>
      writer.set("categories/toys", {
        name: "Toys",
        defaultShopId: "grocery",
        referenceCount: 0,
        deletedAt: Timestamp.now(),
      }),
    { projectId: process.env.GCLOUD_PROJECT!, host: process.env.FIRESTORE_EMULATOR_HOST! },
  );

  const categories = await callTool("owner@example.com", "list_categories");

  assert.equal(categories.isError, false);
  const list = categories.json as { id: string; name: string; defaultShopId: string }[];
  assert.deepEqual(
    list.map(({ id, name, defaultShopId }) => ({ id, name, defaultShopId })),
    [{ id: "pantry", name: "Pantry", defaultShopId: "grocery" }],
  );
});

test("list_foods returns every live Food with its place and perServing, and leaves out a soft-deleted one", async () => {
  await seedLocalHousehold("owner-with-foods");

  const foods = await callTool("owner@example.com", "list_foods");

  assert.equal(foods.isError, false);
  const list = foods.json as { id: string; place?: string; perServing: { kcal: number } }[];
  assert.deepEqual(list.map((food) => food.id).sort(), ["falafel-pita", "protein-bar", "schnitzel-plate"]);
  const schnitzel = list.find((food) => food.id === "schnitzel-plate");
  assert.equal(schnitzel?.place, "work canteen");
  assert.equal(schnitzel?.perServing.kcal, 720);
});

test("add_food adds a Food that list_foods then returns, with estimated kept; a refusal is an error result", async () => {
  await seedLocalHousehold("owner-with-foods");
  const perServing = { kcal: 650, proteinG: 30, carbsG: 70, fatG: 25 };

  const refused = await callTool("owner@example.com", "add_food", {
    name: "Shawarma",
    perServing: { ...perServing, kcal: -1 },
  });
  const added = await callTool("owner@example.com", "add_food", {
    name: "Shawarma",
    place: "night market",
    servingLabel: "1 laffa",
    perServing,
    estimated: true,
  });
  const foods = await callTool("owner@example.com", "list_foods");

  assert.equal(refused.isError, true);
  assert.equal(added.isError, false);
  const { id } = added.json as { id: string };
  const saved = (foods.json as { id: string; place?: string; estimated?: true; perServing: unknown }[]).find(
    (food) => food.id === id,
  );
  assert.equal(saved?.place, "night market");
  assert.equal(saved?.estimated, true);
  assert.deepEqual(saved?.perServing, perServing);
});

test("add_food takes an optional mlPerServing for a drink, which list_foods then returns; a non-positive one is refused", async () => {
  await seedLocalHousehold("owner-with-foods");
  const perServing = { kcal: 160, proteinG: 25, carbsG: 8, fatG: 2 };

  const refused = await callTool("owner@example.com", "add_food", {
    name: "Refused drink",
    perServing,
    mlPerServing: 0,
  });
  const added = await callTool("owner@example.com", "add_food", { name: "Coffee drink", perServing, mlPerServing: 350 });
  const foods = await callTool("owner@example.com", "list_foods");

  assert.equal(refused.isError, true);
  const listed = foods.json as { id: string; name: string; mlPerServing?: number }[];
  assert.equal(listed.some((food) => food.name === "Refused drink"), false, "the refused call wrote nothing");
  const { id } = added.json as { id: string };
  const saved = listed.find((food) => food.id === id);
  assert.equal(saved?.mlPerServing, 350);
});

test("add_food takes an optional gramsPerServing, which list_foods then returns; a non-positive one is refused", async () => {
  await seedLocalHousehold("owner-with-foods");
  const perServing = { kcal: 160, proteinG: 25, carbsG: 8, fatG: 2 };

  for (const gramsPerServing of [0, -1]) {
    const refused = await callTool("owner@example.com", "add_food", { name: "Refused grams", perServing, gramsPerServing });
    assert.equal(refused.isError, true, String(gramsPerServing));
  }
  const added = await callTool("owner@example.com", "add_food", { name: "Weighed dish", perServing, gramsPerServing: 250 });
  const plain = await callTool("owner@example.com", "add_food", { name: "Unweighed dish", perServing });
  const foods = await callTool("owner@example.com", "list_foods");

  const listed = foods.json as { id: string; name: string; gramsPerServing?: number }[];
  assert.equal(listed.some((food) => food.name === "Refused grams"), false, "the refused calls wrote nothing");
  assert.equal(listed.find((food) => food.id === (added.json as { id: string }).id)?.gramsPerServing, 250);
  assert.equal(listed.find((food) => food.id === (plain.json as { id: string }).id)?.gramsPerServing, undefined);
});

test("set_food_nutrition sets a Food's gramsPerServing and keeps it when left out; a non-positive one is refused", async () => {
  await seedLocalHousehold("owner-with-foods");
  await withMcp("owner@example.com", async (client, db) => {
    const food = await addDrink(client);
    const stored = async () => (await getDoc(doc(db, "foods", food))).data();
    const perServing = NEW_PER_SERVING;

    const refused = await client.callTool({
      name: "set_food_nutrition",
      arguments: { foodId: food, perServing, gramsPerServing: 0 },
    });
    const afterRefused = (await stored())?.gramsPerServing;
    await client.callTool({ name: "set_food_nutrition", arguments: { foodId: food, perServing, gramsPerServing: 250 } });
    const set = (await stored())?.gramsPerServing;
    await client.callTool({ name: "set_food_nutrition", arguments: { foodId: food, perServing } });

    assert.equal(refused.isError, true);
    assert.equal(afterRefused, undefined, "the refused call changed nothing");
    assert.equal(set, 250);
    assert.equal((await stored())?.gramsPerServing, 250, "left out keeps the mass");
    assert.equal((await stored())?.mlPerServing, 330, "and the volume");
  });
});

test("add_food takes an optional gramsPerTbsp, which list_foods then returns; a non-positive one is refused", async () => {
  await seedLocalHousehold("owner-with-foods");
  const perServing = { kcal: 160, proteinG: 25, carbsG: 8, fatG: 2 };

  for (const gramsPerTbsp of [0, -1]) {
    const refused = await callTool("owner@example.com", "add_food", { name: "Refused tbsp", perServing, gramsPerTbsp });
    assert.equal(refused.isError, true, String(gramsPerTbsp));
  }
  const added = await callTool("owner@example.com", "add_food", { name: "Honey", perServing, gramsPerTbsp: 21 });
  const plain = await callTool("owner@example.com", "add_food", { name: "Plain", perServing });
  const foods = await callTool("owner@example.com", "list_foods");

  const listed = foods.json as { id: string; name: string; gramsPerTbsp?: number }[];
  assert.equal(listed.some((food) => food.name === "Refused tbsp"), false, "the refused calls wrote nothing");
  assert.equal(listed.find((food) => food.id === (added.json as { id: string }).id)?.gramsPerTbsp, 21);
  assert.equal(listed.find((food) => food.id === (plain.json as { id: string }).id)?.gramsPerTbsp, undefined);
});

test("set_food_nutrition sets a Food's gramsPerTbsp and keeps it when left out; a non-positive one is refused", async () => {
  await seedLocalHousehold("owner-with-foods");
  await withMcp("owner@example.com", async (client, db) => {
    const food = await addDrink(client);
    const stored = async () => (await getDoc(doc(db, "foods", food))).data();
    const perServing = NEW_PER_SERVING;

    const refused = await client.callTool({
      name: "set_food_nutrition",
      arguments: { foodId: food, perServing, gramsPerTbsp: 0 },
    });
    const afterRefused = (await stored())?.gramsPerTbsp;
    await client.callTool({ name: "set_food_nutrition", arguments: { foodId: food, perServing, gramsPerTbsp: 21 } });
    const set = (await stored())?.gramsPerTbsp;
    await client.callTool({ name: "set_food_nutrition", arguments: { foodId: food, perServing } });

    assert.equal(refused.isError, true);
    assert.equal(afterRefused, undefined, "the refused call changed nothing");
    assert.equal(set, 21);
    assert.equal((await stored())?.gramsPerTbsp, 21, "left out keeps the mass");
    assert.equal((await stored())?.mlPerServing, 330, "and the volume");
  });
});

test("set_food_nutrition changes a Food's Nutrition and estimated flag, which list_foods then shows, and leaves its Log Entries alone", async () => {
  await seedLocalHousehold("owner-with-foods");
  const { db, close } = await signedInClient("owner@example.com");
  const { client, close: closeMcp } = await connectedMcpClient(db);
  try {
    const owner = getAuth(db.app).currentUser?.uid ?? "";
    const entries = async () => (await getDocs(collection(db, NUTRITION_LOGS_COLLECTION, owner, "entries"))).docs.map((d) => [d.id, d.data()]);
    const listed = async () => {
      const result = await client.callTool({ name: "list_foods" });
      const foods = JSON.parse((result.content as { text: string }[])[0]?.text ?? "[]") as Record<string, unknown>[];
      return foods.find((f) => f.id === "schnitzel-plate");
    };
    const before = await entries();
    const perServing = NEW_PER_SERVING;

    const set = await client.callTool({
      name: "set_food_nutrition",
      arguments: { foodId: "schnitzel-plate", perServing, estimated: true },
    });
    const estimated = await listed();
    await client.callTool({ name: "set_food_nutrition", arguments: { foodId: "schnitzel-plate", perServing } });
    const sourced = await listed();

    assert.equal(set.isError, undefined);
    assert.deepEqual(estimated?.perServing, perServing);
    assert.equal(estimated?.estimated, true);
    assert.equal(estimated?.name, "Chicken schnitzel plate");
    assert.equal(sourced?.estimated, undefined, "left out clears the flag");
    const bar = { kcal: 200, proteinG: 25, carbsG: 20, fatG: 6 };
    await client.callTool({
      name: "set_food_nutrition",
      arguments: { foodId: "protein-bar", perServing: bar, estimated: true },
    });
    const barDoc = (await getDoc(doc(db, "foods", "protein-bar"))).data();
    assert.equal(barDoc?.estimated, true, "set on a Food that started without the flag");
    assert.deepEqual(barDoc?.perServing, bar);
    assert.deepEqual(await entries(), before);
  } finally {
    await closeMcp();
    await close();
  }
});

test("set_food_nutrition refuses invalid Nutrition, an unknown Food and a soft-deleted Food, and changes nothing", async () => {
  await seedLocalHousehold("owner-with-foods");
  const perServing = NEW_PER_SERVING;
  const refusals: Record<string, unknown>[] = [
    { foodId: "schnitzel-plate", perServing: { ...perServing, kcal: -1 } },
    { foodId: "schnitzel-plate", perServing: { kcal: 5 } },
    { foodId: "no-such-food", perServing },
    { foodId: "old-salad", perServing },
  ];
  for (const args of refusals) {
    assert.equal((await callTool("owner@example.com", "set_food_nutrition", args)).isError, true, JSON.stringify(args));
  }
  const { db, close } = await signedInClient("owner@example.com");
  try {
    const schnitzel = (await getDoc(doc(db, "foods", "schnitzel-plate"))).data();
    const oldSalad = (await getDoc(doc(db, "foods", "old-salad"))).data();
    assert.deepEqual(schnitzel?.perServing, { kcal: 720, proteinG: 38, carbsG: 64, fatG: 33 });
    assert.equal(schnitzel?.estimated, true);
    assert.deepEqual(oldSalad?.perServing, { kcal: 180, proteinG: 6, carbsG: 14, fatG: 11 });
    assert.equal((await getDoc(doc(db, "foods", "no-such-food"))).exists(), false);
  } finally {
    await close();
  }
});

test("add_food's description tells Claude to save an estimate with estimated: true", async () => {
  const { db, close } = await signedInClient("owner@example.com");
  const { client, close: closeMcp } = await connectedMcpClient(db);
  try {
    const { tools } = await client.listTools();
    assert.match(tools.find((tool) => tool.name === "add_food")?.description ?? "", /estimated: true/);
  } finally {
    await closeMcp();
    await close();
  }
});

test("log_food's description tells Claude a quick entry with estimated numbers must pass estimated: true", async () => {
  const { db, close } = await signedInClient("owner@example.com");
  const { client, close: closeMcp } = await connectedMcpClient(db);
  try {
    const { tools } = await client.listTools();
    assert.match(
      tools.find((tool) => tool.name === "log_food")?.description ?? "",
      /quick entry whose nutrition is an estimate.*must pass `estimated: true`/,
    );
  } finally {
    await closeMcp();
    await close();
  }
});

/** The Log Entry `id` in the signed-in Member's own log, as stored. */
async function storedEntry(db: Firestore, id: string): Promise<Record<string, any> | undefined> {
  const owner = getAuth(db.app).currentUser?.uid ?? "";
  return (await getDoc(doc(db, "nutritionLogs", owner, "entries", id))).data();
}

async function logAsOwner(args: Record<string, unknown>) {
  await seedLocalHousehold("owner-with-foods");
  const { db, close } = await signedInClient("owner@example.com");
  const { client, close: closeMcp } = await connectedMcpClient(db);
  try {
    const result = await client.callTool({ name: "log_food", arguments: args });
    const [block] = result.content as { text: string }[];
    const id = result.isError === true ? undefined : (JSON.parse(block?.text ?? "{}") as { id: string }).id;
    return { isError: result.isError === true, entry: id === undefined ? undefined : await storedEntry(db, id) };
  } finally {
    await closeMcp();
    await close();
  }
}

test("log_food from a foodId snapshots the Food's name and its per-serving Nutrition times servings", async () => {
  const { isError, entry } = await logAsOwner({
    foodId: "schnitzel-plate",
    servings: 1.5,
    eatenAt: "2026-11-24T13:00:00",
  });

  assert.equal(isError, false);
  assert.deepEqual(entry?.source, { kind: "food", foodId: "schnitzel-plate" });
  assert.equal(entry?.name, "Chicken schnitzel plate");
  assert.equal(entry?.servings, 1.5);
  assert.deepEqual(entry?.nutrition, { kcal: 1080, proteinG: 57, carbsG: 96, fatG: 49.5 });
  assert.equal(entry?.mealType, "lunch", "guessed from eatenAt's local time");
  assert.equal(entry?.eatenAt.toDate().getHours(), 13);
});

test("log_food defaults servings to 1 and eatenAt to now, and takes an explicit mealType over the guess", async () => {
  const before = Date.now();
  const { entry } = await logAsOwner({ foodId: "protein-bar", mealType: "snack" });

  assert.equal(entry?.servings, 1);
  assert.equal(entry?.mealType, "snack");
  assert.ok(entry?.eatenAt.toMillis() >= before - 1000 && entry?.eatenAt.toMillis() <= Date.now() + 1000);
});

test("log_food guesses the meal type from now when neither mealType nor eatenAt is given", async () => {
  const { entry } = await logAsOwner({ foodId: "protein-bar" });

  assert.equal(entry?.mealType, guessMealType(entry?.eatenAt.toDate()));
});

test("log_food guesses the meal type in the offset eatenAt carries", async () => {
  const { entry } = await logAsOwner({ foodId: "protein-bar", eatenAt: "2026-11-24T08:00:00+09:00" });

  assert.equal(entry?.mealType, "breakfast");
});

test("log_food of a quick name and Nutrition logs a quick entry", async () => {
  const { isError, entry } = await logAsOwner({
    name: "Street corn",
    nutrition: { kcal: 200, proteinG: 5, carbsG: 30, fatG: 8 },
    servings: 2,
    eatenAt: "2026-11-24T22:00:00",
  });

  assert.equal(isError, false);
  assert.deepEqual(entry?.source, { kind: "quick" });
  assert.equal(entry?.name, "Street corn");
  assert.deepEqual(entry?.nutrition, { kcal: 400, proteinG: 10, carbsG: 60, fatG: 16 });
  assert.equal(entry?.mealType, "snack");
});

test("log_food refuses a soft-deleted or missing Food, no source, or both sources", async () => {
  const nutrition = { kcal: 1, proteinG: 1, carbsG: 1, fatG: 1 };
  for (const args of [
    { foodId: "old-salad" },
    { foodId: "no-such-food" },
    {},
    { name: "Only a name" },
    { foodId: "protein-bar", name: "Both", nutrition },
    { foodId: "protein-bar", servings: 0 },
  ]) {
    assert.equal((await logAsOwner(args)).isError, true, JSON.stringify(args));
  }
});

test("a non-Member's tool call is an error result, with no records", async () => {
  await seedLocalHousehold("owner-with-recipes");

  const result = await callTool("stranger@example.com", "list_items");

  assert.equal(result.isError, true);
});

test("add_catalogue_item adds an Item that list_items then returns; a schema refusal is an error result", async () => {
  await seedLocalHousehold("owner-with-recipes");

  const refused = await callTool("owner@example.com", "add_catalogue_item", {
    name: "Rice",
    categoryId: "pantry",
    necessity: "vital",
  });
  const added = await callTool("owner@example.com", "add_catalogue_item", {
    name: "Rice",
    categoryId: "pantry",
    necessity: "important",
  });
  const items = await callTool("owner@example.com", "list_items");

  assert.equal(refused.isError, true);
  assert.equal(added.isError, false);
  const { id } = added.json as { id: string };
  assert.ok((items.json as { id: string }[]).some((item) => item.id === id));
});

test("log_food of a quick entry with estimated: true stores the flag, and without it stores none", async () => {
  const nutrition = { kcal: 200, proteinG: 5, carbsG: 30, fatG: 8 };
  const flagged = await logAsOwner({ name: "Street corn", nutrition, estimated: true });
  const plain = await logAsOwner({ name: "Street corn", nutrition });

  assert.equal(flagged.isError, false);
  assert.equal(flagged.entry?.estimated, true);
  assert.equal("estimated" in (plain.entry ?? {}), false);
});

test("log_food from an estimated Food copies the flag, and ignores an estimated argument for a Food without it", async () => {
  const fromEstimated = await logAsOwner({ foodId: "schnitzel-plate" });
  const fromPlain = await logAsOwner({ foodId: "protein-bar", estimated: true });

  assert.equal(fromEstimated.entry?.estimated, true);
  assert.equal(fromPlain.isError, false);
  assert.equal("estimated" in (fromPlain.entry ?? {}), false);
});

test("log_food ignores estimated: false, for a quick entry and for a Food", async () => {
  const nutrition = { kcal: 200, proteinG: 5, carbsG: 30, fatG: 8 };
  const quick = await logAsOwner({ name: "Label bar", nutrition, estimated: false });
  const fromEstimated = await logAsOwner({ foodId: "schnitzel-plate", estimated: false });

  assert.equal(quick.isError, false);
  assert.equal("estimated" in (quick.entry ?? {}), false);
  assert.equal(fromEstimated.isError, false);
  assert.equal(fromEstimated.entry?.estimated, true);
});

test("set_food_nutrition sets a Food's mlPerServing and keeps it when left out; a non-positive one is refused", async () => {
  await seedLocalHousehold("owner-with-foods");
  await withMcp("owner@example.com", async (client, db) => {
    const drink = await addDrink(client);
    const stored = async () => (await getDoc(doc(db, "foods", drink))).data();
    const perServing = NEW_PER_SERVING;

    const refused = await client.callTool({
      name: "set_food_nutrition",
      arguments: { foodId: drink, perServing, mlPerServing: -5 },
    });
    const afterRefused = (await stored())?.mlPerServing;
    await client.callTool({
      name: "set_food_nutrition",
      arguments: { foodId: drink, perServing, mlPerServing: 350 },
    });
    const set = (await stored())?.mlPerServing;
    await client.callTool({ name: "set_food_nutrition", arguments: { foodId: drink, perServing } });

    assert.equal(refused.isError, true);
    assert.equal(afterRefused, 330, "the refused call changed nothing");
    assert.equal(set, 350);
    assert.equal((await stored())?.mlPerServing, 350, "left out keeps the drink's volume");
  });
});

test("set_food_nutrition clears a Food's mlPerServing with null, keeping its other fields", async () => {
  await seedLocalHousehold("owner-with-foods");
  await withMcp("owner@example.com", async (client, db) => {
    const drink = await addDrink(client);
    const stored = async () => (await getDoc(doc(db, "foods", drink))).data();
    const before = await stored();
    const perServing = { ...NEW_PER_SERVING, kcal: NEW_PER_SERVING.kcal + 1 };

    const cleared = await client.callTool({
      name: "set_food_nutrition",
      arguments: { foodId: drink, perServing, mlPerServing: null },
    });
    const data = await stored();
    const again = await client.callTool({
      name: "set_food_nutrition",
      arguments: { foodId: drink, perServing, mlPerServing: null },
    });

    assert.equal(before?.mlPerServing, 330, "the seeded drink had a volume");
    assert.notEqual(cleared.isError, true);
    assert.equal(data !== undefined && "mlPerServing" in data, false);
    assert.deepEqual(data?.perServing, perServing);
    assert.equal(data?.name, "Test drink");
    assert.notEqual(again.isError, true, "null on a Food without a volume is a no-op");
    assert.equal((await stored())?.mlPerServing, undefined);
  });
});

test("log_food takes mlPerServing for a quick entry, and an entry from a Food copies the Food's", async () => {
  const quick = await logAsOwner({
    name: "Protein shake",
    nutrition: { kcal: 160, proteinG: 25, carbsG: 8, fatG: 2 },
    mlPerServing: 330,
    servings: 2,
  });
  const plain = await logAsOwner({ name: "Street corn", nutrition: { kcal: 200, proteinG: 5, carbsG: 30, fatG: 8 } });
  const refused = await logAsOwner({
    name: "Water",
    nutrition: { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 },
    mlPerServing: 0,
  });

  assert.equal(quick.entry?.mlPerServing, 330, "per serving, not times the 2 servings");
  assert.equal(plain.entry?.mlPerServing, undefined);
  assert.equal(refused.isError, true);
});

test("log_food from a Food copies its gramsPerServing; a quick entry has none", async () => {
  await seedLocalHousehold("owner-with-foods");
  await withMcp("owner@example.com", async (client, db) => {
    const idOf = (result: Awaited<ReturnType<Client["callTool"]>>) =>
      (JSON.parse((result.content as { text: string }[])[0]?.text ?? "{}") as { id: string }).id;
    const added = await client.callTool({
      name: "add_food",
      arguments: { name: "Weighed dish", perServing: NEW_PER_SERVING, gramsPerServing: 250 },
    });
    const fromFood = await client.callTool({ name: "log_food", arguments: { foodId: idOf(added), servings: 2 } });
    const quick = await client.callTool({
      name: "log_food",
      arguments: { name: "Quick dish", nutrition: NEW_PER_SERVING },
    });

    assert.equal((await storedEntry(db, idOf(fromFood)))?.gramsPerServing, 250, "per serving, not times the 2 servings");
    assert.equal((await storedEntry(db, idOf(quick)))?.gramsPerServing, undefined);
  });
});

test("log_food from a drink Food copies its mlPerServing and ignores one given", async () => {
  await seedLocalHousehold("owner-with-foods");
  await withMcp("owner@example.com", async (client, db) => {
    const drink = await addDrink(client);
    const result = await client.callTool({
      name: "log_food",
      arguments: { foodId: drink, servings: 2, mlPerServing: 999 },
    });
    const { id } = JSON.parse((result.content as { text: string }[])[0]?.text ?? "{}") as { id: string };

    assert.equal((await storedEntry(db, id))?.mlPerServing, 330, "the Food's volume per serving, not the one passed");
  });
});

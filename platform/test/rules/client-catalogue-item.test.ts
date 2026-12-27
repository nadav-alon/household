import { test } from "node:test";
import assert from "node:assert/strict";
import {
  collection,
  disableNetwork,
  doc,
  enableNetwork,
  getDoc,
  getDocFromServer,
  getDocs,
  increment,
  setDoc,
  writeBatch,
} from "firebase/firestore";
import { ZodError } from "zod";
import { barcode } from "../../src/core/barcode.ts";
import { categoryId } from "../../src/catalogue/category.ts";
import { shopId } from "../../src/catalogue/shop.ts";
import { addCatalogueItem, ItemNameTakenError } from "../../src/client/index.ts";
import { seedLocalHousehold, signedInClient } from "./mcp-client.ts";

test("addCatalogueItem writes the Item and its CatalogueItem and counts the Category", async () => {
  await seedLocalHousehold("owner-with-recipes");
  const { db, close } = await signedInClient("owner@example.com");
  try {
    const before = (await getDoc(doc(db, "categories", "pantry"))).data()?.referenceCount;

    const id = await addCatalogueItem(db, {
      name: "Rice",
      categoryId: categoryId("pantry"),
      necessity: "important",
      shopId: shopId("grocery"),
    });

    assert.equal((await getDoc(doc(db, "items", id))).data()?.state, "enough");
    assert.equal((await getDoc(doc(db, "catalogueItems", id))).data()?.categoryId, "pantry");
    assert.equal((await getDoc(doc(db, "categories", "pantry"))).data()?.referenceCount, before + 1);
  } finally {
    await close();
  }
});

test("addCatalogueItem refuses what the schema refuses, before sending anything", async () => {
  await seedLocalHousehold("owner-with-recipes");
  const { db, close } = await signedInClient("owner@example.com");
  try {
    const countDocs = async (name: string) => (await getDocs(collection(db, name))).size;
    const before = {
      referenceCount: (await getDoc(doc(db, "categories", "pantry"))).data()?.referenceCount,
      items: await countDocs("items"),
      catalogueItems: await countDocs("catalogueItems"),
    };

    await assert.rejects(
      addCatalogueItem(db, {
        name: "Rice",
        categoryId: categoryId("pantry"),
        necessity: "vital" as never,
      }),
      ZodError,
    );
    await assert.rejects(
      addCatalogueItem(db, { name: "Rice", categoryId: "" as never, necessity: "important" }),
      ZodError,
    );

    assert.equal((await getDoc(doc(db, "categories", "pantry"))).data()?.referenceCount, before.referenceCount);
    assert.equal(await countDocs("items"), before.items);
    assert.equal(await countDocs("catalogueItems"), before.catalogueItems);
  } finally {
    await close();
  }
});

test("addCatalogueItem refuses a name an Item in the same Category has, writing nothing", async () => {
  await seedLocalHousehold("owner-with-recipes");
  const { db, close } = await signedInClient("owner@example.com");
  try {
    const add = (name: string, category: string) =>
      addCatalogueItem(db, { name, categoryId: categoryId(category), necessity: "important" });
    await add("Basmati Rice", "pantry");
    const countDocs = async (name: string) => (await getDocs(collection(db, name))).size;
    const state = async () => ({
      referenceCount: (await getDoc(doc(db, "categories", "pantry"))).data()?.referenceCount,
      items: await countDocs("items"),
      catalogueItems: await countDocs("catalogueItems"),
    });
    const before = await state();

    await assert.rejects(add("  basmati RICE ", "pantry"), ItemNameTakenError);
    assert.deepEqual(await state(), before);

    const batch = writeBatch(db);
    batch.set(doc(db, "categories", "spices"), {
      name: "Spices",
      defaultShopId: "grocery",
      referenceCount: 0,
    });
    batch.update(doc(db, "shops", "grocery"), { referenceCount: increment(1) });
    await batch.commit();
    await add("Basmati Rice", "spices");
  } finally {
    await close();
  }
});

test("addCatalogueItem accepts a name only a soft-deleted Item in the Category has", async () => {
  await seedLocalHousehold("owner-with-recipes");
  const { db, close } = await signedInClient("owner@example.com");
  try {
    const id = await addCatalogueItem(db, {
      name: "Cinnamon",
      categoryId: categoryId("pantry"),
      necessity: "optional",
    });

    assert.equal((await getDoc(doc(db, "items", id))).data()?.name, "Cinnamon");
  } finally {
    await close();
  }
});

test("addCatalogueItem as a non-Member is refused by the rules", async () => {
  await seedLocalHousehold("owner-with-recipes");
  const { db, close } = await signedInClient("stranger@example.com");
  try {
    await assert.rejects(
      addCatalogueItem(db, { name: "Rice", categoryId: categoryId("pantry"), necessity: "important" }),
      { code: "permission-denied" },
    );
  } finally {
    await close();
  }
});

test("offline, addCatalogueItem queues the Item, its CatalogueItem and both counts in one batch", async () => {
  await seedLocalHousehold("owner-with-recipes");
  const { db, close } = await signedInClient("owner@example.com");
  try {
    const count = async (collectionName: string, id: string) =>
      (await getDoc(doc(db, collectionName, id))).data()?.referenceCount as number;
    const before = {
      category: await count("categories", "pantry"),
      shop: await count("shops", "grocery"),
    };

    await disableNetwork(db);
    const pending = addCatalogueItem(db, {
      name: "Rice",
      categoryId: categoryId("pantry"),
      necessity: "important",
      shopId: shopId("grocery"),
    });
    // The name check is awaited from the cache; the batch is queued right after it.
    let queued: { id: string }[] = [];
    for (let i = 0; i < 50 && queued.length < 1; i++) {
      await new Promise((resolve) => setTimeout(resolve, 20));
      queued = (await getDocs(collection(db, "items"))).docs.filter(
        (d) => d.metadata.hasPendingWrites,
      );
    }
    assert.equal(queued.length, 1);
    assert.equal(await count("categories", "pantry"), before.category + 1);
    assert.equal(await count("shops", "grocery"), before.shop + 1);

    await enableNetwork(db);
    const id = await pending;
    assert.equal(queued[0]?.id, id);
    assert.equal((await getDocFromServer(doc(db, "catalogueItems", id))).data()?.categoryId, "pantry");
    assert.equal(
      (await getDocFromServer(doc(db, "shops", "grocery"))).data()?.referenceCount,
      before.shop + 1,
    );
  } finally {
    await close();
  }
});

test("addCatalogueItem with a barcode held by another Item moves it in the same batch", async () => {
  await seedLocalHousehold("owner-with-recipes");
  const { db, close } = await signedInClient("owner@example.com");
  try {
    const gtin = barcode("012345678905");
    const keep = barcode("099887766554");
    const holder = doc(collection(db, "items"));
    await setDoc(holder, { name: "Old rice", state: "enough", barcodes: [gtin, keep] });

    const id = await addCatalogueItem(db, {
      name: "Rice",
      categoryId: categoryId("pantry"),
      necessity: "important",
      barcode: gtin,
    });

    assert.deepEqual((await getDoc(doc(db, "items", id))).data()?.barcodes, [gtin]);
    assert.deepEqual((await getDoc(holder)).data()?.barcodes, [keep]);
  } finally {
    await close();
  }
});

test("addCatalogueItem with a barcode as a non-Member is refused at the holder query", async () => {
  await seedLocalHousehold("owner-with-recipes");
  const { db, close } = await signedInClient("stranger@example.com");
  try {
    await assert.rejects(
      addCatalogueItem(db, {
        name: "Rice",
        categoryId: categoryId("pantry"),
        necessity: "important",
        barcode: barcode("012345678905"),
      }),
      { code: "permission-denied" },
    );
  } finally {
    await close();
  }
});

test("offline, addCatalogueItem with a cached holder queues the barcode move in the same batch", async () => {
  await seedLocalHousehold("owner-with-recipes");
  const { db, close } = await signedInClient("owner@example.com");
  try {
    const gtin = barcode("012345678905");
    const holder = doc(collection(db, "items"));
    await setDoc(holder, { name: "Old rice", state: "enough", barcodes: [gtin] });
    await getDoc(holder);

    await disableNetwork(db);
    const pending = addCatalogueItem(db, {
      name: "Rice",
      categoryId: categoryId("pantry"),
      necessity: "important",
      barcode: gtin,
    });
    // The holder query is awaited from the cache; the batch is queued right after it.
    let pendingItems: unknown[] = [];
    for (let i = 0; i < 50 && pendingItems.length < 2; i++) {
      await new Promise((resolve) => setTimeout(resolve, 20));
      pendingItems = (await getDocs(collection(db, "items"))).docs.filter(
        (d) => d.metadata.hasPendingWrites,
      );
    }
    assert.equal(pendingItems.length, 2);
    assert.deepEqual((await getDoc(holder)).data()?.barcodes, []);

    await enableNetwork(db);
    const newId = await pending;
    assert.deepEqual((await getDocFromServer(doc(db, "items", newId))).data()?.barcodes, [gtin]);
    assert.deepEqual((await getDocFromServer(holder)).data()?.barcodes, []);
  } finally {
    await close();
  }
});

import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";

const root = new URL("..", import.meta.url).pathname;
const packages = ["platform", "ui", "apps/catalogue", "apps/recipes", "apps/nutrition"];
const map = readFileSync(`${root}CONTEXT-MAP.md`, "utf8");

test("CONTEXT-MAP.md names every package's CONTEXT.md and docs/adr/ that exists", () => {
  for (const pkg of packages) {
    for (const path of [`${pkg}/CONTEXT.md`, `${pkg}/docs/adr/`]) {
      if (existsSync(`${root}${path}`)) assert.ok(map.includes(`\`${path}\``), `${path} is not in CONTEXT-MAP.md`);
    }
  }
});

test("CONTEXT-MAP.md names every package, including those without a CONTEXT.md or docs/adr/", () => {
  for (const pkg of packages) assert.ok(map.includes(`\`${pkg}/\``), `${pkg}/ is not in CONTEXT-MAP.md`);
});

const shared = [
  "Household", "Member", "Owner", "Invite", "Item", "Category", "Shop", "State", "Necessity", "Store", "Tag",
  "Soft delete", "Recipe", "Ingredient", "Unlinked Ingredient", "Bought", "Wanted Recipe",
];

const definitions = (path: string) =>
  [...readFileSync(`${root}${path}`, "utf8").matchAll(/^\*\*(.+?)\*\*:/gm)].map((match) => match[1]);

test("each shared term is defined once, in platform's CONTEXT.md", () => {
  for (const term of shared) {
    const where = packages.filter((pkg) => existsSync(`${root}${pkg}/CONTEXT.md`) && definitions(`${pkg}/CONTEXT.md`).includes(term));
    assert.deepEqual(where, ["platform"], `${term} is defined in ${where.join(", ") || "no CONTEXT.md"}`);
  }
});

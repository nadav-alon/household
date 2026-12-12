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

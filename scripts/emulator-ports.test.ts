import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const packages = ["platform", "apps/catalogue", "apps/recipes", "apps/nutrition"];

test("no emulator port is shared between the platform and the three apps", () => {
  const owners = new Map<number, string>();
  for (const dir of packages) {
    const { emulators } = JSON.parse(readFileSync(new URL(`../${dir}/firebase.json`, import.meta.url), "utf8"));
    for (const [service, { port }] of Object.entries<{ port?: number }>(emulators)) {
      if (port === undefined) continue;
      const owner = `${dir} ${service}`;
      assert.equal(owners.get(port), undefined, `port ${port} is used by both ${owners.get(port)} and ${owner}`);
      owners.set(port, owner);
    }
  }
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { migrationId } from "../../src/core/migration-id.ts";
import { MIN_REQUIRED_PLATFORM, PLATFORM_VERSION } from "../../src/core/platform.ts";
import { platformMetaWrite, readAppliedMigrations, recordMigrationWrite } from "./platform-doc.ts";

test("reads applied ids from a doc that has no version yet", () => {
  assert.deepEqual([...readAppliedMigrations({ appliedMigrations: ["001-a"] })], ["001-a"]);
});

test("a missing doc or field means none applied", () => {
  assert.equal(readAppliedMigrations(undefined).size, 0);
  assert.equal(readAppliedMigrations({ version: "1.0.0" }).size, 0);
});

test("a malformed appliedMigrations throws instead of reading as empty", () => {
  assert.throws(() => readAppliedMigrations({ appliedMigrations: ["not-an-id"] }), /malformed/);
  assert.throws(() => readAppliedMigrations({ appliedMigrations: "001-a" }), /malformed/);
});

test("the record and version writes merge and touch disjoint fields", () => {
  const record = recordMigrationWrite(migrationId("001-a"));
  const meta = platformMetaWrite({ version: PLATFORM_VERSION, minRequiredPlatform: MIN_REQUIRED_PLATFORM });
  assert.equal(record.options.merge, true);
  assert.equal(meta.options.merge, true);
  assert.deepEqual(Object.keys(record.data), ["appliedMigrations"]);
  assert.deepEqual(Object.keys(meta.data).sort(), ["minRequiredPlatform", "version"]);
});

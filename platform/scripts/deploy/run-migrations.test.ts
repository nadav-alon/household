import { test } from "node:test";
import assert from "node:assert/strict";
import { migrationId, type MigrationId } from "../../src/core/migration-id.ts";
import { runMigrations, type Migration } from "./run-migrations.ts";

function recording(rawIds: string[], calls: string[], failing?: string): Migration<null>[] {
  const failingId = failing === undefined ? undefined : migrationId(failing);
  return rawIds.map(migrationId).map((id) => ({
    id,
    run: () => {
      if (id === failingId) throw new Error(`${id} failed`);
      calls.push(`run ${id}`);
    },
  }));
}

test("runs the unapplied steps in order and records each after it runs", async () => {
  const calls: string[] = [];
  const ran = await runMigrations(recording(["001-a", "002-b", "003-c"], calls), {
    context: null,
    applied: new Set([migrationId("001-a")]),
    record: (id) => {
      calls.push(`record ${id}`);
    },
  });
  assert.deepEqual(calls, ["run 002-b", "record 002-b", "run 003-c", "record 003-c"]);
  assert.deepEqual(ran, ["002-b", "003-c"]);
});

test("runs nothing when every step is already applied", async () => {
  const calls: string[] = [];
  const ran = await runMigrations(recording(["001-a", "002-b"], calls), {
    context: null,
    applied: new Set([migrationId("001-a"), migrationId("002-b")]),
    record: (id) => {
      calls.push(`record ${id}`);
    },
  });
  assert.deepEqual(calls, []);
  assert.deepEqual(ran, []);
});

test("a failing step rejects, and it and the later steps are left unrecorded", async () => {
  const calls: string[] = [];
  await assert.rejects(
    runMigrations(recording(["001-a", "002-b", "003-c"], calls, "002-b"), {
      context: null,
      applied: new Set<MigrationId>(),
      record: (id) => {
        calls.push(`record ${id}`);
      },
    }),
    /002-b failed/,
  );
  assert.deepEqual(calls, ["run 001-a", "record 001-a"]);
});

test("refuses steps whose ids are not strictly ascending", async () => {
  const calls: string[] = [];
  await assert.rejects(
    runMigrations(recording(["002-b", "001-a"], calls), { context: null, applied: new Set<MigrationId>(), record: () => {} }),
    /out of order/,
  );
  assert.deepEqual(calls, []);
});

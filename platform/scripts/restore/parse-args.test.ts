import { test } from "node:test";
import assert from "node:assert/strict";
import { parseRestoreArgs } from "./parse-args.ts";

test("reads --project and --in in either order, with overwrite off by default", () => {
  const expected = { projectId: "my-household-42", inDir: "dump", overwrite: false };
  assert.deepEqual(parseRestoreArgs(["--project", "my-household-42", "--in", "dump"]), expected);
  assert.deepEqual(parseRestoreArgs(["--in", "dump", "--project", "my-household-42"]), expected);
});

test("--overwrite turns overwrite on", () => {
  assert.equal(parseRestoreArgs(["--project", "my-household-42", "--in", "dump", "--overwrite"]).overwrite, true);
});

test("refuses to run without --project or --in", () => {
  assert.throws(() => parseRestoreArgs(["--in", "dump"]), /Usage: --project <id> --in <dir>/);
  assert.throws(() => parseRestoreArgs(["--project", "my-household-42"]), /Usage: --project <id> --in <dir>/);
});

test("refuses --in with another flag as its value", () => {
  assert.throws(() => parseRestoreArgs(["--project", "my-household-42", "--in", "--overwrite"]), /Not a directory for --in/);
});

test("rejects a value that isn't a valid Firebase project id", () => {
  assert.throws(() => parseRestoreArgs(["--project", "AB", "--in", "dump"]), /Not a Firebase project id/);
});

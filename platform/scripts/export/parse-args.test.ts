import { test } from "node:test";
import assert from "node:assert/strict";
import { parseExportArgs } from "./parse-args.ts";

test("reads --project and --out in either order", () => {
  const expected = { projectId: "my-household-42", outDir: "dump" };
  assert.deepEqual(parseExportArgs(["--project", "my-household-42", "--out", "dump"]), expected);
  assert.deepEqual(parseExportArgs(["--out", "dump", "--project", "my-household-42"]), expected);
});

test("refuses to run without --project", () => {
  assert.throws(() => parseExportArgs(["--out", "dump"]), /Usage: --project <id> --out <dir>/);
});

test("refuses to run without --out", () => {
  assert.throws(() => parseExportArgs(["--project", "my-household-42"]), /Usage: --project <id> --out <dir>/);
});

test("refuses --out with no value, or with another flag as its value", () => {
  assert.throws(() => parseExportArgs(["--project", "my-household-42", "--out"]), /Usage/);
  assert.throws(() => parseExportArgs(["--out", "--project", "my-household-42"]), /Not a directory for --out/);
});

test("rejects a value that isn't a valid Firebase project id", () => {
  assert.throws(() => parseExportArgs(["--project", "AB", "--out", "dump"]), /Not a Firebase project id/);
});

test("refuses --project with another flag as its value", () => {
  assert.throws(() => parseExportArgs(["--project", "--out", "dump"]), /Not a Firebase project id/);
});

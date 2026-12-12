import assert from "node:assert/strict";
import { test } from "node:test";
import { parseUxArgs } from "./ux.ts";

test("names the app's workspace and passes the other arguments through", () => {
  assert.deepEqual(parseUxArgs(["--scenario", "fresh", "--app", "recipes"]), { app: "recipes", rest: ["--scenario", "fresh"] });
});

test("refuses a missing or unknown app with usage", () => {
  assert.throws(() => parseUxArgs(["--scenario", "fresh"]), /Usage: npm run ux -- --app <catalogue\|recipes\|nutrition>/);
  assert.throws(() => parseUxArgs(["--app", "platform"]), /Usage/);
  assert.throws(() => parseUxArgs(["--app"]), /Usage/);
});

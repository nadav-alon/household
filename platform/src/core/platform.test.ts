import { test } from "node:test";
import assert from "node:assert/strict";
import packageJson from "../../package.json" with { type: "json" };
import { MIN_APP_VERSION, PLATFORM_VERSION, PLATFORM_DOC_PATH, checkPlatform, platformMetaSchema } from "./platform.ts";
import { semver, semverMajor, semverMinor } from "./semver.ts";

test("doc path", () => {
  assert.equal(PLATFORM_DOC_PATH, "meta/platform");
});

test("accepts a semver version", () => {
  assert.equal(platformMetaSchema.safeParse({ version: "0.1.0" }).success, true);
});

test("tolerates unknown fields", () => {
  const result = platformMetaSchema.safeParse({ version: "0.1.0", deployedAt: "0.1.0" });
  assert.ok(result.success);
  assert.equal("deployedAt" in result.data, false);
});

test("rejects a missing version", () => {
  assert.equal(platformMetaSchema.safeParse({}).success, false);
});

test("rejects a non-semver version", () => {
  assert.equal(platformMetaSchema.safeParse({ version: "v1" }).success, false);
});

test("rejects a non-string version", () => {
  assert.equal(platformMetaSchema.safeParse({ version: 1 }).success, false);
});

test("checkPlatform: ok when the deployed version equals the required one", () => {
  assert.equal(checkPlatform(semver("1.2.3"), semver("1.2.3")), "ok");
});

test("checkPlatform: ok when the deployed minor trails the required one", () => {
  assert.equal(checkPlatform(semver("1.1.0"), semver("1.2.3")), "ok");
});

test("checkPlatform: outdated when the deployed major trails the required one", () => {
  assert.equal(checkPlatform(semver("1.9.9"), semver("2.0.0")), "outdated");
});

test("checkPlatform: ok when the deployed version is newer than required", () => {
  assert.equal(checkPlatform(semver("3.0.0"), semver("2.0.0")), "ok");
});

test("checkPlatform: missing when nothing has been deployed", () => {
  assert.equal(checkPlatform(undefined, semver("1.0.0")), "missing");
});

test("checkPlatform: defaults required to the platform version this build requires", () => {
  assert.equal(PLATFORM_VERSION, packageJson.version);

  const newerMajor = semver(`${semverMajor(PLATFORM_VERSION) + 1}.0.0`);
  const newerMinor = semver(`${semverMajor(PLATFORM_VERSION)}.${semverMinor(PLATFORM_VERSION) + 1}.0`);
  assert.equal(checkPlatform(PLATFORM_VERSION), "ok");
  assert.equal(checkPlatform(PLATFORM_VERSION, newerMajor), "outdated");
  // Only pre-1.0 does a newer minor break, so only then does it tell the default's minor apart.
  if (semverMajor(PLATFORM_VERSION) === 0) {
    assert.equal(checkPlatform(PLATFORM_VERSION, newerMinor), "outdated");
  }
});

test("checkPlatform: pre-1.0, an older minor is outdated", () => {
  assert.equal(checkPlatform(semver("0.1.0"), semver("0.2.0")), "outdated");
});

test("checkPlatform: pre-1.0, an equal minor is ok", () => {
  assert.equal(checkPlatform(semver("0.2.0"), semver("0.2.0")), "ok");
});

test("checkPlatform: pre-1.0, a newer minor is ok", () => {
  assert.equal(checkPlatform(semver("0.3.0"), semver("0.2.0")), "ok");
});

test("checkPlatform: pre-1.0 deployed against a non-zero required major is outdated regardless of minor", () => {
  assert.equal(checkPlatform(semver("0.9.0"), semver("1.0.0")), "outdated");
});

test("checkPlatform: a non-zero deployed major against a pre-1.0 required major is ok regardless of minor", () => {
  assert.equal(checkPlatform(semver("1.0.0"), semver("0.9.0")), "ok");
});

test("platformMetaSchema: minAppVersion is optional and must be a semver", () => {
  assert.equal(platformMetaSchema.safeParse({ version: "0.1.0", minAppVersion: "0.1.0" }).success, true);
  assert.equal(platformMetaSchema.safeParse({ version: "0.1.0", minAppVersion: "v1" }).success, false);
});

test("checkPlatform: appOutdated when the app's required version is below minAppVersion", () => {
  assert.equal(checkPlatform(semver("0.5.0"), semver("0.3.0"), semver("0.4.0")), "appOutdated");
  assert.equal(checkPlatform(semver("1.5.0"), semver("1.2.3"), semver("1.2.4")), "appOutdated");
});

test("checkPlatform: ok when the app's required version meets or exceeds minAppVersion", () => {
  assert.equal(checkPlatform(semver("0.5.0"), semver("0.4.0"), semver("0.4.0")), "ok");
  assert.equal(checkPlatform(semver("0.5.0"), semver("0.4.1"), semver("0.4.0")), "ok");
});

test("checkPlatform: without minAppVersion behaves as before", () => {
  assert.equal(checkPlatform(semver("0.5.0"), semver("0.1.0")), "ok");
});

test("checkPlatform: a platform too old for the app reads outdated before appOutdated", () => {
  assert.equal(checkPlatform(semver("0.1.0"), semver("0.3.0"), semver("0.4.0")), "outdated");
});

test("checkPlatform: missing wins over minAppVersion", () => {
  assert.equal(checkPlatform(undefined, semver("0.1.0"), semver("0.4.0")), "missing");
});

test("MIN_APP_VERSION: never above this build's own PLATFORM_VERSION, so the build passes its own gate", () => {
  assert.equal(checkPlatform(PLATFORM_VERSION, PLATFORM_VERSION, MIN_APP_VERSION), "ok");
});

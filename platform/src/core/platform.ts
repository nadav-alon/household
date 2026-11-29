import { z } from "zod";
import packageJson from "../../package.json" with { type: "json" };
import { semver, semverBelow, semverMajor, semverMinor, semverSchema, type Semver } from "./semver.ts";

/** Written by each household deploy; apps check it with `checkPlatform` against the platform version they were built against. */
export const PLATFORM_DOC_PATH = "meta/platform";

export const platformMetaSchema = z.object({
  version: semverSchema,
  /** The oldest platform version an app may be built against; absent means no floor. */
  minAppVersion: semverSchema.optional(),
});

export type PlatformMeta = z.infer<typeof platformMetaSchema>;

/**
 * `ok`: the deployed platform's breaking digit (the major, or pre-1.0 the minor) supports
 * `required`. `outdated`: the household hasn't deployed a platform new enough for `required`
 * yet. `appOutdated`: the deployed platform is new enough, but the app's `required` version is
 * below the deploy's `minAppVersion`, so the app must update. `missing`: nothing has deployed
 * `meta/platform` at all.
 */
export type PlatformCheck = "ok" | "outdated" | "appOutdated" | "missing";

/** The platform version this build requires, from `package.json`: the default `required` for `checkPlatform`. */
export const PLATFORM_VERSION = semver(packageJson.version);

/**
 * The oldest platform version an app may be built against, written to `meta/platform` by deploy.
 * Raised by hand when a release breaks apps built against an older one (`RELEASING.md`).
 */
export const MIN_APP_VERSION = semver("0.31.0");

/**
 * Compares a deployed `meta/platform` version against the version an app requires, and `required`
 * against the deploy's `minAppVersion` when it has one.
 */
export function checkPlatform(
  deployed: Semver | undefined,
  required: Semver = PLATFORM_VERSION,
  minAppVersion?: Semver,
): PlatformCheck {
  if (deployed === undefined) {
    return "missing";
  }
  if (deployedSupports(deployed, required) === "outdated") {
    return "outdated";
  }
  if (minAppVersion !== undefined && semverBelow(required, minAppVersion)) {
    return "appOutdated";
  }
  return "ok";
}

function deployedSupports(deployed: Semver, required: Semver): "ok" | "outdated" {
  const deployedMajor = semverMajor(deployed);
  const requiredMajor = semverMajor(required);
  if (deployedMajor !== requiredMajor) {
    return deployedMajor < requiredMajor ? "outdated" : "ok";
  }
  // Pre-1.0, the API has no stable shape yet, so semver moves the breaking digit from the
  // major (pinned at 0) down to the minor.
  if (requiredMajor === 0) {
    return semverMinor(deployed) < semverMinor(required) ? "outdated" : "ok";
  }
  return "ok";
}

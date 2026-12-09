import { z } from "zod";
import packageJson from "../../package.json" with { type: "json" };
import { migrationIdSchema } from "./migration-id.ts";
import { semver, semverBelow, semverMajor, semverMinor, semverSchema, type Semver } from "./semver.ts";

/** Written by each household deploy; apps check it with `checkPlatform` against the platform version they were built against. */
export const PLATFORM_DOC_PATH = "meta/platform";

export const platformMetaSchema = z.object({
  version: semverSchema,
  /** The oldest platform version an app may be built against; absent means no floor. */
  minRequiredPlatform: semverSchema.optional(),
  /** Ids of the data migrations deploy has run; absent means none. */
  appliedMigrations: z.array(migrationIdSchema).optional(),
});

export type PlatformMeta = z.infer<typeof platformMetaSchema>;

/**
 * `ok`: the deployed platform's breaking digit (the major, or pre-1.0 the minor) supports
 * `required`. `outdated`: the household hasn't deployed a platform new enough for `required`
 * yet. `appOutdated`: the deployed platform is new enough, but the app's `required` version is
 * below the deploy's `minRequiredPlatform`, so the app must update. `missing`: nothing has deployed
 * `meta/platform` at all.
 */
export type PlatformCheck = "ok" | "outdated" | "appOutdated" | "missing";

/** The platform version this build requires, from `package.json`: the default `required` for `checkPlatform`. */
export const PLATFORM_VERSION = semver(packageJson.version);

/**
 * The oldest platform version an app may be built against, written to `meta/platform` by deploy.
 * Raised by hand when a release breaks apps built against an older one (`RELEASING.md`).
 * 0.32.1 is the last release whose rules tightened what an older app could write: a Food written with
 * an `itemId` must write its `itemFoods` claim in the same batch.
 */
export const MIN_REQUIRED_PLATFORM = semver("0.32.1");

/**
 * Compares a deployed `meta/platform` doc's version against the version an app requires, and `required`
 * against the deploy's `minRequiredPlatform` when it has one.
 */
export function checkPlatform(meta: PlatformMeta | undefined, required: Semver = PLATFORM_VERSION): PlatformCheck {
  if (meta === undefined) {
    return "missing";
  }
  if (!deployedSupports(meta.version, required)) {
    return "outdated";
  }
  if (meta.minRequiredPlatform !== undefined && semverBelow(required, meta.minRequiredPlatform)) {
    return "appOutdated";
  }
  return "ok";
}

function deployedSupports(deployed: Semver, required: Semver): boolean {
  const deployedMajor = semverMajor(deployed);
  const requiredMajor = semverMajor(required);
  if (deployedMajor !== requiredMajor) {
    return deployedMajor > requiredMajor;
  }
  // Pre-1.0, the API has no stable shape yet, so semver moves the breaking digit from the
  // major (pinned at 0) down to the minor.
  if (requiredMajor === 0) {
    return semverMinor(deployed) >= semverMinor(required);
  }
  return true;
}

import { z } from "zod";
import packageJson from "../../package.json" with { type: "json" };
import { migrationIdSchema } from "./migration-id.js";
import { semver, semverBelow, semverMajor, semverMinor, semverSchema } from "./semver.js";
/** Written by each household deploy; apps check it with `checkPlatform` against the platform version they were built against. */
export const PLATFORM_DOC_PATH = "meta/platform";
export const platformMetaSchema = z.object({
    version: semverSchema,
    /** The oldest platform version an app may be built against; absent means no floor. */
    minRequiredPlatform: semverSchema.optional(),
    /** Ids of the data migrations deploy has run; absent means none. */
    appliedMigrations: z.array(migrationIdSchema).optional(),
});
/** The platform version this build requires, from `package.json`: the default `required` for `checkPlatform`. */
export const PLATFORM_VERSION = semver(packageJson.version);
/**
 * The oldest platform version an app may be built against, written to `meta/platform` by deploy.
 * Raised by hand when a release breaks apps built against an older one (`RELEASING.md`).
 * 0.32.1 is the first release whose rules require an `itemFoods` claim in the same batch as a Food
 * written with an `itemId`.
 */
export const MIN_REQUIRED_PLATFORM = semver("0.32.1");
/**
 * Compares a deployed `meta/platform` doc's version against the version an app requires, and `required`
 * against the deploy's `minRequiredPlatform` when it has one.
 */
export function checkPlatform(meta, required = PLATFORM_VERSION) {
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
function deployedSupports(deployed, required) {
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

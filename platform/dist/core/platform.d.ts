import { z } from "zod";
import { type Semver } from "./semver.ts";
/** Written by each household deploy; apps check it with `checkPlatform` against the platform version they were built against. */
export declare const PLATFORM_DOC_PATH = "meta/platform";
export declare const platformMetaSchema: z.ZodObject<{
    version: z.core.$ZodBranded<z.ZodString, "Semver", "out">;
    minRequiredPlatform: z.ZodOptional<z.core.$ZodBranded<z.ZodString, "Semver", "out">>;
    appliedMigrations: z.ZodOptional<z.ZodArray<z.core.$ZodBranded<z.ZodString, "MigrationId", "out">>>;
}, z.core.$strip>;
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
export declare const PLATFORM_VERSION: string & z.$brand<"Semver">;
/**
 * The oldest platform version an app may be built against, written to `meta/platform` by deploy.
 * Raised by hand when a release breaks apps built against an older one (`RELEASING.md`).
 * 0.32.1 is the first release whose rules require an `itemFoods` claim in the same batch as a Food
 * written with an `itemId`.
 */
export declare const MIN_REQUIRED_PLATFORM: string & z.$brand<"Semver">;
/**
 * Compares a deployed `meta/platform` doc's version against the version an app requires, and `required`
 * against the deploy's `minRequiredPlatform` when it has one.
 */
export declare function checkPlatform(meta: PlatformMeta | undefined, required?: Semver): PlatformCheck;

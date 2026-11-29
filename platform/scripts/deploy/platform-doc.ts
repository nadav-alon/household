import { FieldValue } from "firebase-admin/firestore";
import { z } from "zod";
import { migrationIdSchema, type MigrationId } from "../../src/core/migration-id.ts";
import type { PlatformMeta } from "../../src/core/platform.ts";

/** A `set(data, options)` call on `meta/platform`; both writes merge, so neither erases the other's fields. */
export type PlatformWrite = { readonly data: object; readonly options: { readonly merge: true } };

const appliedMigrationsSchema = z.array(migrationIdSchema).optional();

/**
 * The migration ids `meta/platform` lists as applied, read on their own: the doc may not have a
 * `version` yet (a first deploy whose migrations ran but whose rules deploy failed). Throws when
 * the field is present but malformed, rather than treating it as empty and re-running every step.
 */
export function readAppliedMigrations(data: Record<string, unknown> | undefined): Set<MigrationId> {
  const result = appliedMigrationsSchema.safeParse(data?.appliedMigrations);
  if (!result.success) {
    throw new Error(`meta/platform's appliedMigrations is malformed: ${result.error.message}`);
  }
  return new Set(result.data ?? []);
}

export function recordMigrationWrite(id: MigrationId): PlatformWrite {
  return { data: { appliedMigrations: FieldValue.arrayUnion(id) }, options: { merge: true } };
}

export function platformMetaWrite(meta: PlatformMeta): PlatformWrite {
  return { data: meta, options: { merge: true } };
}

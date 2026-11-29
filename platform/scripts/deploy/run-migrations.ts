import type { MigrationId } from "../../src/core/migration-id.ts";

/**
 * One data migration. `id` sorts in the order the steps must run. `run` must be idempotent: a step that finished but
 * whose record failed to write runs again on the next deploy.
 */
export type Migration<Context> = {
  readonly id: MigrationId;
  readonly run: (context: Context) => Promise<void> | void;
};

export type MigrationRun<Context> = {
  readonly context: Context;
  /** Ids already recorded as applied. */
  readonly applied: ReadonlySet<MigrationId>;
  /** Persists one id as applied. */
  readonly record: (id: MigrationId) => Promise<void> | void;
};

/**
 * Runs the unapplied `migrations` in order, recording each right after it succeeds. A failing step
 * rejects, so the steps after it are neither run nor recorded and the deploy stops before the
 * rules go live. Returns the ids it ran.
 */
export async function runMigrations<Context>(
  migrations: readonly Migration<Context>[],
  { context, applied, record }: MigrationRun<Context>,
): Promise<MigrationId[]> {
  assertOrdered(migrations);
  const ran: MigrationId[] = [];
  for (const migration of migrations) {
    if (applied.has(migration.id)) continue;
    await migration.run(context);
    await record(migration.id);
    ran.push(migration.id);
  }
  return ran;
}

function assertOrdered(migrations: readonly { readonly id: MigrationId }[]): void {
  for (let i = 1; i < migrations.length; i++) {
    if (migrations[i - 1]!.id >= migrations[i]!.id) {
      throw new Error(
        `Migrations out of order: ${JSON.stringify(migrations[i]!.id)} must sort after ${JSON.stringify(migrations[i - 1]!.id)}`,
      );
    }
  }
}

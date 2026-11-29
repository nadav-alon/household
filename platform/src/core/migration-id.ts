import { z } from "zod";

/** A data migration's id: a zero-padded number and a name (`001-reference-count-backfill`), so ids sort in run order. */
export const migrationIdSchema = z
  .string()
  .regex(/^\d{3}-[a-z0-9]+(?:-[a-z0-9]+)*$/)
  .brand<"MigrationId">();

export type MigrationId = z.infer<typeof migrationIdSchema>;

export function migrationId(value: string): MigrationId {
  const result = migrationIdSchema.safeParse(value);
  if (!result.success) {
    throw new Error(`Not a MigrationId: ${JSON.stringify(value)}`);
  }
  return result.data;
}

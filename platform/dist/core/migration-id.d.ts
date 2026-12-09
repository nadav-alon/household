import { z } from "zod";
/** A data migration's id: a zero-padded number and a name (`001-reference-count-backfill`), so ids sort in run order. */
export declare const migrationIdSchema: z.core.$ZodBranded<z.ZodString, "MigrationId", "out">;
export type MigrationId = z.infer<typeof migrationIdSchema>;
export declare function migrationId(value: string): MigrationId;

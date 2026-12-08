import { z } from "zod";
/** `waterLogs/{uid}`: a Member's water log, whose `entries` subcollection holds their Water Entries. */
export declare const WATER_LOGS_COLLECTION = "waterLogs";
/** `waterLogs/{uid}/entries/{id}`: one Water Entry per document. */
export declare const WATER_ENTRIES_COLLECTION = "entries";
/**
 * Water a Member drank (see **Water Entry** in CONTEXT.md): `amountMl` at `drankAt`. `googleHealthId`
 * is the hydration data point it was pushed as, with `googleHealthStale` and a soft-deleted entry
 * meaning what they mean on a Log Entry. `drankAt` accepts a `Date` as well as a Firestore
 * timestamp, as the client writes it.
 */
export declare const waterEntrySchema: z.ZodObject<{
    drankAt: z.ZodUnion<readonly [z.ZodDate, z.ZodCustom<import("../core/timestamp.ts").FirestoreTimestamp, import("../core/timestamp.ts").FirestoreTimestamp>]>;
    amountMl: z.core.$ZodBranded<z.ZodNumber, "Milliliters", "out">;
    googleHealthId: z.ZodOptional<z.ZodString & z.ZodType<import("./log-entry.ts").GoogleHealthId, string, z.core.$ZodTypeInternals<import("./log-entry.ts").GoogleHealthId, string>>>;
    googleHealthStale: z.ZodOptional<z.ZodLiteral<true>>;
    deletedAt: z.ZodOptional<z.ZodCustom<import("../core/timestamp.ts").FirestoreTimestamp, import("../core/timestamp.ts").FirestoreTimestamp>>;
}, z.core.$loose>;
export type WaterEntry = z.infer<typeof waterEntrySchema>;

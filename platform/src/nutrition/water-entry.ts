import { z } from "zod";
import { deletedAtSchema, firestoreTimestampSchema } from "../core/index.ts";
import { googleHealthIdSchema } from "./log-entry.ts";
import { millilitersSchema } from "./hydration.ts";

/** `waterLogs/{uid}`: a Member's water log, whose `entries` subcollection holds their Water Entries. */
export const WATER_LOGS_COLLECTION = "waterLogs";

/** `waterLogs/{uid}/entries/{id}`: one Water Entry per document. */
export const WATER_ENTRIES_COLLECTION = "entries";

/**
 * Water a Member drank (see **Water Entry** in CONTEXT.md): `amountMl` at `drankAt`. `googleHealthId`
 * is the hydration data point it was pushed as, with `googleHealthStale` and a soft-deleted entry
 * meaning what they mean on a Log Entry. `drankAt` accepts a `Date` as well as a Firestore
 * timestamp, as the client writes it.
 */
export const waterEntrySchema = z
  .looseObject({
    drankAt: z.union([z.date(), firestoreTimestampSchema]),
    amountMl: millilitersSchema,
    googleHealthId: googleHealthIdSchema.optional(),
    googleHealthStale: z.literal(true).optional(),
    deletedAt: deletedAtSchema,
  })
  .refine((entry) => entry.googleHealthStale === undefined || entry.googleHealthId !== undefined, {
    message: "googleHealthStale is only valid alongside googleHealthId",
    path: ["googleHealthStale"],
  });

export type WaterEntry = z.infer<typeof waterEntrySchema>;

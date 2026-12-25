import { z } from "zod";
import { deletedAtSchema, firestoreTimestampSchema } from "../core/index.js";
import { foodIdSchema } from "./food.js";
import { optionalMillilitersSchema } from "./hydration.js";
import { nutritionSchema } from "./nutrition.js";
import { optionalPositiveGramsSchema } from "./positive-grams.js";
/** `nutritionLogs/{uid}`: a Member's log, whose `entries` subcollection holds their Log Entries. */
export const NUTRITION_LOGS_COLLECTION = "nutritionLogs";
/** `nutritionLogs/{uid}/entries/{id}`: one Log Entry per document. */
export const LOG_ENTRIES_COLLECTION = "entries";
/** The guard. */
export function isLogEntryId(value) {
    return value.length > 0;
}
/** The constructor: narrows, or throws naming the offending value. */
export function logEntryId(value) {
    if (!isLogEntryId(value)) {
        throw new Error(`LogEntryId must not be empty, got ${JSON.stringify(value)}`);
    }
    return value;
}
export const logEntryIdSchema = z.string().refine(isLogEntryId, "LogEntryId must not be empty");
/** The guard. */
export function isGoogleHealthId(value) {
    return value.length > 0;
}
/** The constructor: narrows, or throws naming the offending value. */
export function googleHealthId(value) {
    if (!isGoogleHealthId(value)) {
        throw new Error(`GoogleHealthId must not be empty, got ${JSON.stringify(value)}`);
    }
    return value;
}
export const googleHealthIdSchema = z.string().refine(isGoogleHealthId, "GoogleHealthId must not be empty");
export const MEAL_TYPES = ["breakfast", "lunch", "dinner", "snack"];
export const mealTypeSchema = z.enum(MEAL_TYPES);
/** What a Log Entry was made from: a saved Food, or a one-off `quick` entry with no Food. */
export const logEntrySourceSchema = z.discriminatedUnion("kind", [
    z.looseObject({ kind: z.literal("food"), foodId: foodIdSchema }),
    z.looseObject({ kind: z.literal("quick") }),
]);
/**
 * One thing a Member ate (see **Log Entry** in CONTEXT.md). `name` and `nutrition` are snapshots,
 * so editing a Food later never rewrites history; `nutrition` is the entry's totals, for all
 * `servings`. `googleHealthId` is the data point it was pushed as; absent means not yet synced.
 * `googleHealthStale: true` says that data point no longer matches the entry, and is only valid
 * alongside `googleHealthId`; `false` is spelled as absence. A soft-deleted entry still carrying
 * `googleHealthId` is a pending removal from Google Health.
 * `mlPerServing` snapshots the drink's volume per serving, as `nutrition` snapshots its macros: the
 * entry's volume is that times `servings`; absent means it is not a drink.
 * `gramsPerServing` snapshots the mass of one serving in grams the same way; absent means it was
 * not known.
 * `hydrationGoogleHealthId` and `hydrationGoogleHealthStale` carry the same sync state for the
 * drink's hydration data point, which a drink entry (one with `mlPerServing`) is pushed as in
 * addition to its nutrition one.
 * `estimated` says the numbers are an estimate, not a label or source; absent means they are not.
 * `eatenAt` accepts a `Date` as well as a Firestore timestamp, as the client writes it.
 */
export const logEntrySchema = z
    .looseObject({
    eatenAt: z.union([z.date(), firestoreTimestampSchema]),
    mealType: mealTypeSchema,
    source: logEntrySourceSchema,
    name: z.string().min(1),
    servings: z.number().positive(),
    nutrition: nutritionSchema,
    mlPerServing: optionalMillilitersSchema,
    gramsPerServing: optionalPositiveGramsSchema,
    googleHealthId: googleHealthIdSchema.optional(),
    googleHealthStale: z.literal(true).optional(),
    hydrationGoogleHealthId: googleHealthIdSchema.optional(),
    hydrationGoogleHealthStale: z.literal(true).optional(),
    estimated: z.literal(true).optional(),
    deletedAt: deletedAtSchema,
})
    .refine((entry) => entry.googleHealthStale === undefined || entry.googleHealthId !== undefined, {
    message: "googleHealthStale is only valid alongside googleHealthId",
    path: ["googleHealthStale"],
})
    .refine((entry) => entry.hydrationGoogleHealthStale === undefined || entry.hydrationGoogleHealthId !== undefined, {
    message: "hydrationGoogleHealthStale is only valid alongside hydrationGoogleHealthId",
    path: ["hydrationGoogleHealthStale"],
});

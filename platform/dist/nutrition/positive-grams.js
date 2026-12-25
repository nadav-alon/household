import { z } from "zod";
const positiveGramsSchema = z.number().positive().brand();
/** The guard. */
export function isPositiveGrams(value) {
    return positiveGramsSchema.safeParse(value).success;
}
/** The constructor: narrows, or throws naming the offending value. */
export function positiveGrams(value) {
    if (!isPositiveGrams(value))
        throw new Error(`Not PositiveGrams: ${JSON.stringify(value)}`);
    return value;
}
/** The schema every optional gram field in a document uses, so each is positive and branded alike. */
export const optionalPositiveGramsSchema = positiveGramsSchema.optional();

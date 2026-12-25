import { z } from "zod";
declare const positiveGramsSchema: z.core.$ZodBranded<z.ZodNumber, "PositiveGrams", "out">;
/** A mass in grams, above zero and finite: a mass of 0 means nothing. */
export type PositiveGrams = z.infer<typeof positiveGramsSchema>;
/** The guard. */
export declare function isPositiveGrams(value: number): value is PositiveGrams;
/** The constructor: narrows, or throws naming the offending value. */
export declare function positiveGrams(value: number): PositiveGrams;
/** The schema every optional gram field in a document uses, so each is positive and branded alike. */
export declare const optionalPositiveGramsSchema: z.ZodOptional<z.core.$ZodBranded<z.ZodNumber, "PositiveGrams", "out">>;
export {};

import { z } from "zod";

// Exported, unlike the module-private standard in docs/project-standards.md, because
// `optionalPositiveGramsSchema` composes it; the guard and constructor below stay the way in for values
// written in source.
export const positiveGramsSchema = z.number().positive().brand<"PositiveGrams">();

/** A mass in grams, above zero and finite: a mass of 0 means nothing. */
export type PositiveGrams = z.infer<typeof positiveGramsSchema>;

/** The guard. */
export function isPositiveGrams(value: number): value is PositiveGrams {
  return positiveGramsSchema.safeParse(value).success;
}

/** The constructor: narrows, or throws naming the offending value. */
export function positiveGrams(value: number): PositiveGrams {
  if (!isPositiveGrams(value)) throw new Error(`Not PositiveGrams: ${JSON.stringify(value)}`);
  return value;
}

/** The schema every optional gram field in a document uses, so each is positive and branded alike. */
export const optionalPositiveGramsSchema = positiveGramsSchema.optional();

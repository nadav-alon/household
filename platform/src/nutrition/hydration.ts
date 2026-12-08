import { z } from "zod";

// Exported, unlike the module-private standard in docs/project-standards.md, because
// `waterEntrySchema` composes it for the required `amountMl`; `optionalMillilitersSchema` is its
// optional twin, and the guard and constructor below stay the way in for values written in source.
export const millilitersSchema = z.number().positive().brand<"Milliliters">();

/** A volume of liquid in millilitres, above zero and finite: a volume of 0 means nothing. */
export type Milliliters = z.infer<typeof millilitersSchema>;

/** The guard. */
export function isMilliliters(value: number): value is Milliliters {
  return millilitersSchema.safeParse(value).success;
}

/** The constructor: narrows, or throws naming the offending value. */
export function milliliters(value: number): Milliliters {
  if (!isMilliliters(value)) throw new Error(`Not Milliliters: ${JSON.stringify(value)}`);
  return value;
}

/** The schema every optional ml field in a document uses, so each is positive and branded alike. */
export const optionalMillilitersSchema = millilitersSchema.optional();

import { z } from "zod";
export declare const millilitersSchema: z.core.$ZodBranded<z.ZodNumber, "Milliliters", "out">;
/** A volume of liquid in millilitres, above zero and finite: a volume of 0 means nothing. */
export type Milliliters = z.infer<typeof millilitersSchema>;
/** The guard. */
export declare function isMilliliters(value: number): value is Milliliters;
/** The constructor: narrows, or throws naming the offending value. */
export declare function milliliters(value: number): Milliliters;
/** The schema every optional ml field in a document uses, so each is positive and branded alike. */
export declare const optionalMillilitersSchema: z.ZodOptional<z.core.$ZodBranded<z.ZodNumber, "Milliliters", "out">>;

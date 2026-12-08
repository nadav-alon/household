import { z } from "zod";
/** `nutritionSettings/{uid}`: one doc per Member, keyed by their uid. */
export declare const NUTRITION_SETTINGS_COLLECTION = "nutritionSettings";
/** The glass size, in ml, of a Member who has not set `glassMl`. */
export declare const DEFAULT_GLASS_ML: number & z.$brand<"Milliliters">;
/** The bottle size, in ml, of a Member who has not set `bottleMl`. */
export declare const DEFAULT_BOTTLE_ML: number & z.$brand<"Milliliters">;
/**
 * A Member's private Nutrition Settings (see **Nutrition Settings** in CONTEXT.md). `googleHealthSync`
 * is `true` when the Member pushes their own Log Entries to Google Health; off is spelled as the
 * field's absence, never `false`. `glassMl` and `bottleMl` are the sizes of the Member's glass and
 * bottle; absent means `DEFAULT_GLASS_ML` and `DEFAULT_BOTTLE_ML`. Any other field is refused.
 */
export declare const nutritionSettingsSchema: z.ZodObject<{
    googleHealthSync: z.ZodOptional<z.ZodLiteral<true>>;
    glassMl: z.ZodOptional<z.core.$ZodBranded<z.ZodNumber, "Milliliters", "out">>;
    bottleMl: z.ZodOptional<z.core.$ZodBranded<z.ZodNumber, "Milliliters", "out">>;
}, z.core.$strict>;
export type NutritionSettings = z.infer<typeof nutritionSettingsSchema>;

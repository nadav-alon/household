import { z } from "zod";
import { milliliters, optionalMillilitersSchema } from "./hydration.ts";

/** `nutritionSettings/{uid}`: one doc per Member, keyed by their uid. */
export const NUTRITION_SETTINGS_COLLECTION = "nutritionSettings";

/** The glass size, in ml, of a Member who has not set `glassMl`. */
export const DEFAULT_GLASS_ML = milliliters(200);

/** The bottle size, in ml, of a Member who has not set `bottleMl`. */
export const DEFAULT_BOTTLE_ML = milliliters(946);

/**
 * A Member's private Nutrition Settings (see **Nutrition Settings** in CONTEXT.md). `googleHealthSync`
 * is `true` when the Member pushes their own Log Entries to Google Health; off is spelled as the
 * field's absence, never `false`. `glassMl` and `bottleMl` are the sizes of the Member's glass and
 * bottle; absent means `DEFAULT_GLASS_ML` and `DEFAULT_BOTTLE_ML`. Any other field is refused.
 */
export const nutritionSettingsSchema = z.strictObject({
  googleHealthSync: z.literal(true).optional(),
  glassMl: optionalMillilitersSchema,
  bottleMl: optionalMillilitersSchema,
});

export type NutritionSettings = z.infer<typeof nutritionSettingsSchema>;

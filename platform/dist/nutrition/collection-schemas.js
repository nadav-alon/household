import { NUTRITION_TARGETS_COLLECTION, targetsSchema } from "./targets.js";
import { NUTRITION_SETTINGS_COLLECTION, nutritionSettingsSchema } from "./settings.js";
import { FOODS_COLLECTION, foodSchema } from "./food.js";
import { WATER_ENTRIES_COLLECTION, WATER_LOGS_COLLECTION, waterEntrySchema } from "./water-entry.js";
import { LOG_ENTRIES_COLLECTION, NUTRITION_LOGS_COLLECTION, logEntrySchema } from "./log-entry.js";
/**
 * Every Nutrition collection's zod schema, keyed by its collection name; Log Entries are nested
 * under a Member's uid, so they are keyed by the parent with the id wildcarded.
 */
export const NUTRITION_COLLECTION_SCHEMAS = {
    [NUTRITION_TARGETS_COLLECTION]: targetsSchema,
    [NUTRITION_SETTINGS_COLLECTION]: nutritionSettingsSchema,
    [FOODS_COLLECTION]: foodSchema,
    [`${NUTRITION_LOGS_COLLECTION}/*/${LOG_ENTRIES_COLLECTION}`]: logEntrySchema,
    [`${WATER_LOGS_COLLECTION}/*/${WATER_ENTRIES_COLLECTION}`]: waterEntrySchema,
};

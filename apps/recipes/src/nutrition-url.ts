import { nutrition } from 'data-platform'

/** The Nutrition app shares this origin when deployed. */
const DEFAULT_NUTRITION_URL = '/household/nutrition/'

/**
 * Where the Nutrition app lives. It shares this origin when deployed; set `VITE_NUTRITION_URL` where it
 * does not, as under `vite --mode emulator`.
 */
export function nutritionUrl(): string {
  return import.meta.env.VITE_NUTRITION_URL || DEFAULT_NUTRITION_URL
}

/**
 * Where the Nutrition app's Log screen opens on its confirm step for the Recipe called `name`, carrying
 * its `perServing` Nutrition for the Log Entry to snapshot; `estimated` when that Nutrition is an estimate.
 */
export function logRecipeHref(name: string, perServing: nutrition.Nutrition, estimated: boolean): string {
  const { kcal, proteinG, carbsG, fatG } = perServing
  const params = new URLSearchParams({ recipe: name, kcal: String(kcal), protein: String(proteinG), carbs: String(carbsG), fat: String(fatG) })
  if (estimated) params.set('est', '1')
  return `${nutritionUrl()}#/log?${params}`
}

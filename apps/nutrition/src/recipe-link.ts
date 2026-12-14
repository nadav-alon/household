import { nutrition } from 'data-platform'

/** A Recipe handed over by the recipes app to be logged: its name and its Nutrition per Serving. */
export interface RecipeLink {
  readonly name: string
  readonly perServing: nutrition.Nutrition
  readonly estimated: boolean
}

/** The query key each part of a recipe link is read from. */
const QUERY_KEYS = { name: 'recipe', kcal: 'kcal', proteinG: 'protein', carbsG: 'carbs', fatG: 'fat', estimated: 'est' } as const

function amount(params: URLSearchParams, key: string): number | undefined {
  const text = params.get(key)
  if (text === null || text.trim() === '') return undefined
  const value = Number(text)
  return Number.isFinite(value) && value >= 0 ? value : undefined
}

/**
 * The recipe link a query string carries, or undefined when it names no Recipe or lacks any of the four
 * Nutrition amounts: there is nothing to log without them.
 */
export function parseRecipeLink(query: string): RecipeLink | undefined {
  const params = new URLSearchParams(query)
  const name = params.get(QUERY_KEYS.name)?.trim()
  if (name === undefined || name === '') return undefined
  const kcal = amount(params, QUERY_KEYS.kcal)
  const proteinG = amount(params, QUERY_KEYS.proteinG)
  const carbsG = amount(params, QUERY_KEYS.carbsG)
  const fatG = amount(params, QUERY_KEYS.fatG)
  if (kcal === undefined || proteinG === undefined || carbsG === undefined || fatG === undefined) return undefined
  return {
    name,
    perServing: { kcal: nutrition.kcal(kcal), proteinG: nutrition.grams(proteinG), carbsG: nutrition.grams(carbsG), fatG: nutrition.grams(fatG) },
    estimated: params.get(QUERY_KEYS.estimated) === '1',
  }
}

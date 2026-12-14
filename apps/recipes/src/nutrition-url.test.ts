import { describe, expect, it } from 'vitest'
import { nutrition } from 'data-platform'
import { parseRecipeLink } from '../../nutrition/src/recipe-link.ts'
import { logRecipeHref } from './nutrition-url.ts'

describe('logRecipeHref', () => {
  it.each([true, false])("is read back whole by the Nutrition app's recipe link parser (estimated: %s)", (estimated) => {
    const link = {
      name: 'Pancakes & syrup',
      perServing: { kcal: nutrition.kcal(310.5), proteinG: nutrition.grams(8), carbsG: nutrition.grams(40), fatG: nutrition.grams(12) },
      estimated,
    }
    const href = logRecipeHref(link)
    const [, hash] = href.split('#')
    expect(hash.startsWith('/log?')).toBe(true)
    expect(parseRecipeLink(hash.slice('/log?'.length))).toEqual(link)
  })
})

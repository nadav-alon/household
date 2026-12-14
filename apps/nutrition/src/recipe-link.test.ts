import { describe, expect, it } from 'vitest'
import { nutrition } from 'data-platform'
import { parseRecipeLink } from './recipe-link.ts'

const { grams, kcal } = nutrition

describe('recipe link', () => {
  it('reads a name, the four amounts and the estimated flag', () => {
    expect(parseRecipeLink('recipe=Pancakes+%26+syrup&kcal=310.5&protein=8&carbs=40&fat=12&est=1')).toEqual({
      name: 'Pancakes & syrup',
      perServing: { kcal: kcal(310.5), proteinG: grams(8), carbsG: grams(40), fatG: grams(12) },
      estimated: true,
    })
  })

  it('is not estimated unless it says so', () => {
    expect(parseRecipeLink('recipe=Soup&kcal=200&protein=5&carbs=20&fat=3')).toMatchObject({ name: 'Soup', estimated: false })
  })

  it.each(['kcal=200&protein=5&carbs=20&fat=3', 'recipe=%20&kcal=200&protein=5&carbs=20&fat=3', 'recipe=Soup&kcal=200', 'recipe=Soup&kcal=-1&protein=5&carbs=20&fat=3', 'recipe=Soup&kcal=x&protein=5&carbs=20&fat=3'])(
    'is none when %s',
    (query) => {
      expect(parseRecipeLink(query)).toBeUndefined()
    },
  )
})

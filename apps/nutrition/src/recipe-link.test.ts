import { describe, expect, it } from 'vitest'
import { nutrition } from 'data-platform'
import { parseRecipeLink, recipeLinkQuery } from './recipe-link.ts'

const { grams, kcal } = nutrition

describe('recipe link', () => {
  it('reads back what it wrote', () => {
    const link = { name: 'Pancakes & syrup', perServing: { kcal: kcal(310.5), proteinG: grams(8), carbsG: grams(40), fatG: grams(12) }, estimated: true }
    expect(parseRecipeLink(recipeLinkQuery(link))).toEqual(link)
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

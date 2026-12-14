import { describe, expect, it } from 'vitest'
import { nutrition, type core, type recipes } from 'data-platform'
import { computeNutrition, shownNutrition, type FoodsByItemId } from './recipe-nutrition.ts'
import type { ItemsById } from './makeability.ts'

const id = (value: string) => value as core.ItemId
const per = (kcal: number) => ({ kcal: nutrition.kcal(kcal), proteinG: nutrition.grams(10), carbsG: nutrition.grams(20), fatG: nutrition.grams(5) })

const items: ItemsById = new Map([
  [id('flour'), { name: 'flour', state: 'enough' }],
  [id('milk'), { name: 'milk', state: 'enough' }],
  [id('nofood'), { name: 'x', state: 'enough' }],
  [id('gone'), { name: 'g', state: 'enough', deletedAt: { seconds: 0, nanoseconds: 0 } }],
])
const foods: FoodsByItemId = new Map([
  [id('flour'), { name: 'Flour', perServing: per(100), gramsPerServing: 50, deletedAt: undefined } as nutrition.Food],
  [id('milk'), { name: 'Milk', perServing: per(60), mlPerServing: 200, deletedAt: undefined } as nutrition.Food],
])

function recipe(fields: Partial<recipes.Recipe>): recipes.Recipe {
  return { title: 'R', ingredients: [], prepSteps: [], steps: [], servings: 2, ...fields }
}

describe('computeNutrition', () => {
  it('adds g, ml and piece Ingredients and divides by Servings', () => {
    const result = computeNutrition(
      recipe({
        ingredients: [
          { name: 'flour', itemId: id('flour'), quantity: 100, unit: 'g' },
          { name: 'milk', itemId: id('milk'), quantity: 0.2, unit: 'l' },
          { name: 'flour', itemId: id('flour'), quantity: 1, unit: 'piece' },
        ],
      }),
      items,
      foods,
    )
    // 2 + 1 + 1 servings of 100/60/100 kcal -> (200 + 60 + 100) / 2
    expect(result).toMatchObject({ kind: 'complete', perServing: { kcal: 180, proteinG: 20, carbsG: 40, fatG: 10 } })
  })

  it('names each blocking Ingredient and why', () => {
    const result = computeNutrition(
      recipe({
        ingredients: [
          { name: 'a', quantity: 1, unit: 'g' },
          { name: 'b', itemId: id('nofood'), quantity: 1, unit: 'g' },
          { name: 'c', itemId: id('milk'), quantity: 5, unit: 'g' },
          { name: 'd', itemId: id('flour'), quantity: 5, unit: 'ml' },
          { name: 'e', itemId: id('flour'), quantity: 1, unit: 'cup' },
          { name: 'f', itemId: id('flour') },
          { name: 'ok', itemId: id('flour'), quantity: 50, unit: 'g' },
        ],
      }),
      items,
      foods,
    )
    expect(result.kind).toBe('blocked')
    if (result.kind === 'blocked') {
      expect(result.blockers.map((b) => [b.ingredient.name, b.reason])).toEqual([
        ['a', 'no item'],
        ['b', 'no food'],
        ['c', 'no grams'],
        ['d', 'no ml'],
        ['e', 'unit does not convert'],
        ['f', 'no quantity'],
      ])
    }
  })

  it('names a soft-deleted linked Item as gone, not as unlinked', () => {
    const result = computeNutrition(recipe({ ingredients: [{ name: 'g', itemId: id('gone'), quantity: 1, unit: 'g' }] }), items, foods)
    expect(result).toMatchObject({ kind: 'blocked', blockers: [{ reason: 'item gone' }] })
  })

  it('skips assumed Ingredients', () => {
    const result = computeNutrition(
      recipe({ ingredients: [{ name: 'water', assumed: true }, { name: 'flour', itemId: id('flour'), quantity: 100, unit: 'g' }] }),
      items,
      foods,
    )
    expect(result).toMatchObject({ kind: 'complete', perServing: { kcal: 100 } })
  })

  it('is not computable with no Ingredients, or only assumed ones', () => {
    expect(computeNutrition(recipe({}), items, foods)).toEqual({ kind: 'blocked', blockers: [], servingsMissing: false })
    expect(computeNutrition(recipe({ ingredients: [{ name: 'water', assumed: true }] }), items, foods).kind).toBe('blocked')
  })

  it('is blocked on Servings alone when every Ingredient converts', () => {
    const result = computeNutrition(
      recipe({ servings: undefined, ingredients: [{ name: 'flour', itemId: id('flour'), quantity: 100, unit: 'g' }] }),
      items,
      foods,
    )
    expect(result).toEqual({ kind: 'blocked', blockers: [], servingsMissing: true })
  })
})

describe('shownNutrition', () => {
  const complete = recipe({ ingredients: [{ name: 'flour', itemId: id('flour'), quantity: 100, unit: 'g' }] })
  const blocked = recipe({ ingredients: [{ name: 'a' }] })

  it('prefers a source over computed, computed over an estimate', () => {
    expect(shownNutrition({ ...complete, nutrition: { perServing: per(1), kind: 'source' } }, items, foods).from).toBe('source')
    expect(shownNutrition({ ...complete, nutrition: { perServing: per(1), kind: 'estimate' } }, items, foods).from).toBe('computed')
    expect(shownNutrition({ ...blocked, nutrition: { perServing: per(1), kind: 'estimate' } }, items, foods).from).toBe('estimate')
  })

  it('lets an entered estimate win over a Recipe with no Ingredients, which shows no zero', () => {
    expect(shownNutrition(recipe({ nutrition: { perServing: per(7), kind: 'estimate' } }), items, foods).from).toBe('estimate')
    expect(shownNutrition(recipe({}), items, foods).from).toBe('none')
  })

  it('shows none, with blockers, when nothing is entered or complete', () => {
    expect(shownNutrition(blocked, items, foods)).toMatchObject({ from: 'none', blockers: [{ reason: 'no item' }] })
  })
})

// @vitest-environment node
import { afterAll, describe, expect, it } from 'vitest'
import { recipes } from 'data-platform'
import { memberEmulator } from '../test/emulator.ts'
import { firestoreRecipes } from './firestore-recipes.ts'
import type { SavedRecipe } from './recipes.ts'

const emulator = memberEmulator()

afterAll(() => emulator.close())

const stored = { title: 'Soup', ingredients: [], prepSteps: [], steps: [] }

/** The first list the port delivers. */
function firstList(port: ReturnType<typeof firestoreRecipes>): Promise<readonly SavedRecipe[]> {
  return new Promise((resolve, reject) => {
    const stop = port.watch((list) => {
      stop()
      resolve(list)
    }, reject)
  })
}

describe('firestoreRecipes', () => {
  it('lists live Recipes by title and leaves out a soft-deleted one', async () => {
    const db = await emulator.freshClient()
    await emulator.seed('recipes/b', { ...stored, title: 'Bread' })
    await emulator.seed('recipes/a', { ...stored, title: 'Apple pie' })
    await emulator.seed('recipes/gone', { ...stored, title: 'Gone', deletedAt: { seconds: 1, nanoseconds: 0 } })
    const list = await firstList(firestoreRecipes(db))
    expect(list.map((entry) => entry.recipe.title)).toEqual(['Apple pie', 'Bread'])
  })

  it('saves a Recipe\'s Servings, which the watch then shows', async () => {
    const db = await emulator.freshClient()
    await emulator.seed('recipes/soup', stored)
    const port = firestoreRecipes(db)
    await port.setServings(recipes.recipeId('soup'), 4)
    expect((await firstList(port))[0]?.recipe.servings).toBe(4)
  })
})

import type { recipes } from 'data-platform'
import type { RecipeId } from '../recipes/recipe-store.ts'

/** The three stages of cook mode, in the order a Recipe is walked. */
export const STAGES = ['gather', 'prep', 'cook'] as const

export type Stage = (typeof STAGES)[number]

/** What is ticked in each stage, as positions (from 0) in the Recipe's Ingredients, Prep Steps and Steps. */
export type Ticks = Readonly<Record<Stage, readonly number[]>>

export const NO_TICKS: Ticks = { gather: [], prep: [], cook: [] }

/** What a Recipe's ticks are kept under, on this phone. */
const storageKey = (id: RecipeId) => `recipes:cook:${id}`

declare const fingerprintBrand: unique symbol

/**
 * What the ticks are about: the words of the Ingredients and steps. The ticks are positions, so any edit to
 * these makes them meaningless, and a Recipe whose fingerprint differs from the one they were saved with has none.
 * Linking an Ingredient to an Item changes no words and keeps them.
 */
export type Fingerprint = string & { readonly [fingerprintBrand]: true }

/** The guard: the JSON of the Ingredients' words, the Prep Steps and the Steps. */
export function isFingerprint(value: string): value is Fingerprint {
  try {
    const parsed: unknown = JSON.parse(value)
    if (!Array.isArray(parsed) || parsed.length !== 3 || !parsed.every((part) => Array.isArray(part))) return false
    const [ingredients, prepSteps, steps] = parsed as [unknown[], unknown[], unknown[]]
    return (
      ingredients.every((words) => Array.isArray(words) && words.length === 4) &&
      [...prepSteps, ...steps].every((step) => typeof step === 'string')
    )
  } catch {
    return false
  }
}

/** The constructor: narrows, or throws naming the offending value. */
export function fingerprint(value: string): Fingerprint {
  if (!isFingerprint(value)) throw new Error(`Not a Fingerprint: ${JSON.stringify(value)}`)
  return value
}

/** The Recipe's Fingerprint. */
export function fingerprintOf(recipe: recipes.Recipe): Fingerprint {
  const ingredients = recipe.ingredients.map(({ name, quantity, unit, prepNote }) => [name, quantity, unit, prepNote])
  return fingerprint(JSON.stringify([ingredients, recipe.prepSteps, recipe.steps]))
}

export const hasTicks = (ticks: Ticks) => ticks.gather.length + ticks.prep.length + ticks.cook.length > 0

/** Everything ticked in either. */
export function mergeTicks(a: Ticks, b: Ticks): Ticks {
  const union = (stage: Stage) => [...new Set([...a[stage], ...b[stage]])]
  return { gather: union('gather'), prep: union('prep'), cook: union('cook') }
}

function isPositions(value: unknown): value is number[] {
  return Array.isArray(value) && value.every((entry) => Number.isInteger(entry) && entry >= 0)
}

/** The Recipe's saved ticks; none when nothing is saved, the Recipe was edited since (its saved ticks are dropped), or the saved value is unreadable. */
export function readTicks(id: RecipeId, recipe: recipes.Recipe): Ticks {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(storageKey(id)) ?? 'null')
    if (typeof saved !== 'object' || saved === null) return NO_TICKS
    const { fingerprint: savedFor, ticks } = saved as { fingerprint?: unknown; ticks?: Partial<Record<Stage, unknown>> }
    if (savedFor !== fingerprintOf(recipe)) {
      // An edit made them meaningless; editing the words back must not bring them back.
      localStorage.removeItem(storageKey(id))
      return NO_TICKS
    }
    if (ticks === undefined) return NO_TICKS
    const { gather, prep, cook } = ticks
    return isPositions(gather) && isPositions(prep) && isPositions(cook) ? { gather, prep, cook } : NO_TICKS
  } catch {
    return NO_TICKS
  }
}

/** Keeps the Recipe's ticks on this phone; ticks not kept (no storage, or it is full) are still ticks until cook mode closes. */
export function writeTicks(id: RecipeId, recipe: recipes.Recipe, ticks: Ticks): void {
  try {
    if (hasTicks(ticks)) localStorage.setItem(storageKey(id), JSON.stringify({ fingerprint: fingerprintOf(recipe), ticks }))
    else localStorage.removeItem(storageKey(id))
  } catch {
    // Storage is unavailable; the ticks live in memory only.
  }
}

/** Where cook mode was before Start over, for Undo to bring back. */
export interface Cleared {
  ticks: Ticks
  stage: Stage
}

/** The cook mode on screen for each Recipe, and the Recipe as it shows it. */
const screens = new Map<RecipeId, { recipe: recipes.Recipe; restore: (cleared: Cleared) => void }>()

/** What each Recipe's Undo would bring back, while it still may. */
const undoable = new Map<RecipeId, Cleared>()

/** Has Undo restore through this cook mode, so that it shows what came back; returns what to call when it leaves the screen. */
export function showCook(id: RecipeId, recipe: recipes.Recipe, restore: (cleared: Cleared) => void): () => void {
  const screen = { recipe, restore }
  screens.set(id, screen)
  return () => {
    if (screens.get(id) === screen) screens.delete(id)
  }
}

/** Takes what Start over is clearing; the Undo returned brings it back, whether or not the cook mode it was tapped in is still on screen. */
export function offerUndo(id: RecipeId, recipe: recipes.Recipe, cleared: Cleared): () => void {
  undoable.set(id, cleared)
  return () => {
    if (undoable.get(id) === cleared) undoStartOver(id, recipe, cleared)
  }
}

/** Makes the Recipe's pending Undo do nothing: the cook it would bring back is finished. */
export function forgetUndo(id: RecipeId): void {
  undoable.delete(id)
}

function undoStartOver(id: RecipeId, recipe: recipes.Recipe, cleared: Cleared): void {
  const screen = screens.get(id)
  // The cleared ticks are positions in the Recipe as it was: an edit since then forgets them.
  if (screen) {
    if (fingerprintOf(screen.recipe) === fingerprintOf(recipe)) screen.restore(cleared)
  } else if (!savedForOtherWords(id, recipe)) writeTicks(id, recipe, mergeTicks(readTicks(id, recipe), cleared.ticks))
}

/** Whether ticks are saved for other words than this Recipe's, which only a cook since an edit can have left. */
function savedForOtherWords(id: RecipeId, recipe: recipes.Recipe): boolean {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey(id)) ?? 'null') as { fingerprint?: unknown } | null
    return saved !== null && saved.fingerprint !== fingerprintOf(recipe)
  } catch {
    return false
  }
}

/** How many things there are to tick in each stage. */
const stageSizes = (recipe: recipes.Recipe): Record<Stage, number> => ({
  gather: recipe.ingredients.length,
  prep: recipe.prepSteps.length,
  cook: recipe.steps.length,
})

/**
 * The stages a Recipe is cooked in, in order. A stage with nothing in it is left out; Cook is always there,
 * so the way to finish is too.
 */
export function stagesOf(recipe: recipes.Recipe): readonly Stage[] {
  const sizes = stageSizes(recipe)
  return STAGES.filter((stage) => stage === 'cook' || sizes[stage] > 0)
}

/** Where the Recipe's cook mode opens: the first unticked item of the first stage that has one, else the first stage. */
export function resumeStage(recipe: recipes.Recipe, stages: readonly Stage[], ticks: Ticks): Stage {
  const sizes = stageSizes(recipe)
  return stages.find((stage) => ticks[stage].length < sizes[stage]) ?? stages[stages.length - 1]!
}

import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import type { recipes } from 'data-platform'
import { TopAppBar, TopAppBarActions } from 'household-ui/shell/TopAppBar.tsx'
import { AlertBanner } from 'household-ui/ui/AlertBanner.tsx'
import { Button } from 'household-ui/ui/Button.tsx'
import { Checkbox } from 'household-ui/ui/Checkbox.tsx'
import { showSnackbar } from 'household-ui/ui/Snackbar.tsx'
import { ListRow } from 'household-ui/ui/ListRow.tsx'
import { SegmentedButton } from 'household-ui/ui/SegmentedButton.tsx'
import { returnTo } from '../routes.ts'
import { BackButton } from '../shell/BackButton.tsx'
import { FlagPill } from '../recipes/FlagPill.tsx'
import { classifyIngredient, ingredientLabel, isBought, isWanted, type ItemsById } from '../recipes/makeability.ts'
import type { RecipeId } from '../recipes/recipe-store.ts'
import { flag, ingredientDetail } from '../recipes/ingredient-text.ts'
import { useOnline } from '../connectivity/connectivity.tsx'
import { useWakeLock } from './use-wake-lock.ts'
import { hasTicks, mergeTicks, NO_TICKS, readTicks, resumeStage, fingerprintOf, forgetUndo, offerUndo, showCook, writeTicks, type Stage, type Ticks } from './cook-ticks.ts'

const STAGE_LABEL: Record<Stage, string> = { gather: 'Gather', prep: 'Prep', cook: 'Cook' }
const STAGE_ORDER: readonly Stage[] = ['gather', 'prep', 'cook']

export interface CookModeProps {
  /** The Recipe's id, which its ticks are kept under. */
  recipeId: RecipeId
  recipe: recipes.Recipe
  items: ItemsById
  /** The Recipe's view: where Back goes when there is no earlier screen of the app, and where Done returns to. */
  backHref: string
  /** Writes the Recipe Wanted or not Wanted, as the Recipe view does; resolves once the server has it, which offline is only when the connection returns. */
  onSetWanted: (wanted: boolean) => Promise<void>
}

/**
 * The stages a Recipe is cooked in, in order. A stage with nothing in it is left out; Cook is always there,
 * so the way to finish is too.
 */
export function stagesOf(recipe: recipes.Recipe): readonly Stage[] {
  const stages: Stage[] = []
  if (recipe.ingredients.length > 0) stages.push('gather')
  if (recipe.prepSteps.length > 0) stages.push('prep')
  stages.push('cook')
  return stages
}

/**
 * Marks the first unticked row of a list as the current step and scrolls it into view when it changes.
 * ListRow takes no class or ref, so the mark is set on the row's `<li>` after each render.
 */
function useCurrentRow(rows: readonly unknown[], ticked: readonly number[]) {
  const current = rows.findIndex((_, index) => !ticked.includes(index))
  const listRef = useRef<HTMLUListElement | null>(null)
  const scrolledTo = useRef<number | undefined>(undefined)
  useEffect(() => {
    const elements = listRef.current?.querySelectorAll(':scope > li') ?? []
    elements.forEach((row, index) => {
      row.classList.toggle('cook-row--current', index === current)
      if (index === current) row.setAttribute('aria-current', 'step')
      else row.removeAttribute('aria-current')
    })
    if (scrolledTo.current !== current) {
      scrolledTo.current = current
      elements[current]?.scrollIntoView?.({ block: 'center' })
    }
  })
  return listRef
}

function GatherList({ recipe, items, ticked, onToggle }: { recipe: recipes.Recipe; items: ItemsById; ticked: readonly number[]; onToggle: (index: number) => void }) {
  const listRef = useCurrentRow(recipe.ingredients, ticked)
  return (
    <ul ref={listRef}>
      {recipe.ingredients.map((ingredient, index) => {
        const status = classifyIngredient(ingredient, items, isBought(recipe, ingredient.name))
        const flagged = flag(status)
        return (
          <ListRow
            key={index}
            headline={ingredientLabel(ingredient, items)}
            supporting={ingredientDetail(ingredient) || undefined}
            muted={status.kind === 'missing'}
            trailing={flagged === null ? undefined : <FlagPill text={flagged.text} tone={flagged.tone} />}
            control={<Checkbox checked={ticked.includes(index)} onChange={() => onToggle(index)} />}
          />
        )
      })}
    </ul>
  )
}

/** A checklist of a stage's steps, built from the same rows as Gather; the first unticked one is highlighted and scrolled to. */
function StepsList({ steps, ticked, onToggle }: { steps: readonly string[]; ticked: readonly number[]; onToggle: (index: number) => void }) {
  const listRef = useCurrentRow(steps, ticked)
  return (
    <ul ref={listRef} class="cook-steps">
      {steps.map((step, index) => (
        <ListRow key={index} headline={step} control={<Checkbox checked={ticked.includes(index)} onChange={() => onToggle(index)} />} />
      ))}
    </ul>
  )
}

/** Walks a Recipe through Gather, Prep and Cook under a stepper. */
export function CookMode({ recipeId, recipe, items, backHref, onSetWanted }: CookModeProps) {
  const stages = stagesOf(recipe)
  const mayDim = useWakeLock()
  // Ticks are held with the words they are positions in, as the Recipe can be edited while cook mode is open.
  const words = fingerprintOf(recipe)
  const [held, setHeld] = useState(() => ({ words, ticks: readTicks(recipeId, recipe) }))
  let ticks = held.ticks
  if (held.words !== words) {
    ticks = readTicks(recipeId, recipe)
    setHeld({ words, ticks })
  }
  const [chosenStage, setStage] = useState<Stage>(() => resumeStage(recipe, stages, ticks))
  // An edit can leave the chosen stage with nothing in it: the next one with something takes its place.
  const stage = stages.includes(chosenStage) ? chosenStage : stages.find((s) => STAGE_ORDER.indexOf(s) > STAGE_ORDER.indexOf(chosenStage))!
  if (stage !== chosenStage) setStage(stage)
  const saveTicks = (next: Ticks) => {
    setHeld({ words, ticks: next })
    writeTicks(recipeId, recipe, next)
  }
  // Registered anew on each render, so that Undo acts on the latest ticks and Recipe.
  useLayoutEffect(() =>
    showCook(recipeId, recipe, (cleared) => {
      saveTicks(mergeTicks(ticks, cleared.ticks))
      setStage(cleared.stage)
    }),
  )
  const toggle = (which: Stage, index: number) => {
    const ticked = ticks[which].includes(index) ? ticks[which].filter((i) => i !== index) : [...ticks[which], index]
    saveTicks({ ...ticks, [which]: ticked })
  }
  const anyTicked = hasTicks(ticks)
  const startOver = () => {
    const undo = offerUndo(recipeId, recipe, { ticks, stage })
    saveTicks(NO_TICKS)
    setStage(stages[0]!)
    showSnackbar({
      text: 'Progress cleared',
      action: {
        label: 'Undo',
        onAction: undo,
      },
    })
  }
  const [failure, setFailure] = useState<string | null>(null)
  const finish = () => {
    saveTicks(NO_TICKS)
    forgetUndo(recipeId)
    returnTo(backHref)
  }
  // Done was pressed on a Wanted Recipe and its un-Want write has not settled. Offline, a write reaches the local copy
  // at once but is answered only once the connection returns, so while offline Done finishes when the Recipe shows
  // it is no longer Wanted, as the Recipe view does. Online it still waits for the write, so a refusal is shown.
  const online = useOnline()
  const [donePending, setDonePending] = useState(false)
  const finished = useRef(false)
  const finishOnce = () => {
    if (finished.current) return
    finished.current = true
    finish()
  }
  useEffect(() => {
    if (donePending && !online && !isWanted(recipe)) finishOnce()
  }, [donePending, online, recipe])
  const next = stages[stages.indexOf(stage) + 1]
  return (
    <TopAppBar title={recipe.title}>
      <main class="screen cook-mode">
        <BackButton fallback={backHref} />
        {anyTicked && (
          <TopAppBarActions>
            <Button
              variant="text"
              onClick={startOver}
            >
              Start over
            </Button>
          </TopAppBarActions>
        )}
        {failure !== null && <AlertBanner message={failure} />}
        {mayDim && <p class="cook-wake-note">Your screen may sleep while you cook.</p>}
        <SegmentedButton
          label="Stage"
          fill
          value={stage}
          onChange={setStage}
          options={stages.map((value) => ({ value, label: STAGE_LABEL[value] }))}
        />
        {stage === 'gather' && <GatherList recipe={recipe} items={items} ticked={ticks.gather} onToggle={(i) => toggle('gather', i)} />}
        {stage === 'prep' && <StepsList steps={recipe.prepSteps} ticked={ticks.prep} onToggle={(i) => toggle('prep', i)} />}
        {stage === 'cook' && <StepsList steps={recipe.steps} ticked={ticks.cook} onToggle={(i) => toggle('cook', i)} />}
        {stage === 'cook' && (
          <Button
            variant="filled"
            onClick={() => {
              // Making the Recipe un-Wants it. Online, Done finishes when the write settles; if the write fails, say so
              // and stay, ticks kept, so Done can be tried again. Offline, Done finishes once the Recipe reads not
              // Wanted; a write refused after that, once the connection returns, is no longer shown.
              if (!isWanted(recipe)) return finishOnce()
              setFailure(null)
              setDonePending(true)
              onSetWanted(false).then(finishOnce, (error: unknown) => {
                if (finished.current) return
                setDonePending(false)
                setFailure(error instanceof Error ? error.message : String(error))
              })
            }}
          >
            Done
          </Button>
        )}
        {next !== undefined && (
          <Button variant="filled" onClick={() => setStage(next)}>
            Next
          </Button>
        )}
      </main>
    </TopAppBar>
  )
}

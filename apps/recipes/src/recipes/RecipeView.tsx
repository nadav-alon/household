import type { RefObject } from 'preact'
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import { recipes, type core } from 'data-platform'
import { TopAppBar, TopAppBarActions } from 'household-ui/shell/TopAppBar.tsx'
import { AlertBanner } from 'household-ui/ui/AlertBanner.tsx'
import { Button } from 'household-ui/ui/Button.tsx'
import { ListRow } from 'household-ui/ui/ListRow.tsx'
import { SectionHeading } from 'household-ui/ui/SectionHeading.tsx'
import { showSnackbar } from 'household-ui/ui/Snackbar.tsx'
import { Switch } from 'household-ui/ui/Switch.tsx'
import { TextField } from 'household-ui/ui/TextField.tsx'
import { logRecipeHref, nutritionUrl } from '../nutrition-url.ts'
import type { ItemsPort } from '../items/items-port.ts'
import { BackButton } from '../shell/BackButton.tsx'
import { CatalogueHandOff } from '../shell/CatalogueHandOff.tsx'
import { HOME_HREF, addToCatalogueHref, isPlainClick, navigate } from '../routes.ts'
import { FlagPill } from './FlagPill.tsx'
import { flag, ingredientDetail } from './ingredient-text.ts'
import { hasTicks, readTicks } from '../cook/cook-ticks.ts'
import type { RecipeId } from './recipe-store.ts'
import { classifyIngredient, ingredientLabel, isBought, isWanted, type ItemsById } from './makeability.ts'

export interface RecipeViewProps {
  /** The Recipe's id, which the Catalogue's return URL names. */
  recipeId: RecipeId
  recipe: recipes.Recipe
  items: ItemsById
  /** The live Foods by Item, which a Recipe's Nutrition is added up from; `null` while they have not arrived or could not be read, when the Nutrition is left out. */
  foods?: recipes.FoodsByItemId | null
  /** Where "Ran out" writes an Item's State. */
  itemsPort: ItemsPort
  /** Where the link to the Recipe's editor points. */
  editHref: string
  /** Where the Cook button opens cook mode. */
  cookHref: string
  /** Writes the Recipe Wanted or not Wanted; resolves once the server has it; rejects offline. */
  onSetWanted: (wanted: boolean) => Promise<void>
  /** Saves the Recipe's Servings; resolves once the Recipe has them. Without it a Recipe with no Servings cannot be logged. */
  onSetServings?: (servings: number) => Promise<void>
  /** Leaves for the Nutrition app at `href`, once a Recipe's Servings are saved; leaves the page by default. */
  goToNutrition?: (href: string) => void
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/** The Item a "Ran out" or "Have it" tap marks, named in its snackbar. */
interface ItemMarking {
  /** The name of the Item whose State changes, which the snackbar names rather than the Ingredient. */
  itemName: string
  itemId: core.ItemId
  /** The Item's State before the tap, which Undo puts back. */
  previous: core.State
}

/** What an Undo of a marking puts back. */
interface MarkingUndo {
  itemId: core.ItemId
  /** The State the marking gave the Item; Undo acts only while the Item still has it. */
  set: core.State
  /** The State Undo puts back. */
  restore: core.State
  /** Called just before Undo writes `restore`. */
  onRestore?: () => void
  /** Called when that write is refused. */
  onRefused?: () => void
}

/**
 * Puts a marked Item back to `restore`, but only while it is still the `set` State that marking gave it; a newer State is left alone.
 * It reads the Item from the port when called, so it holds after the Recipe view is gone.
 */
function undoMarking(itemsPort: ItemsPort, { itemId, set, restore, onRestore, onRefused }: MarkingUndo): void {
  let settled = false
  let stop: (() => void) | undefined
  const finish = () => {
    settled = true
    stop?.()
  }
  stop = itemsPort.watchItems(
    (items) => {
      if (settled) return
      // The write starts before the watch ends, while the port still knows the Item's State.
      if (items.find((item) => item.id === itemId)?.state === set) {
        onRestore?.()
        itemsPort.setItemState(itemId, restore).catch((error: unknown) => {
          onRefused?.()
          showSnackbar({ text: messageOf(error) })
        })
      }
      finish()
    },
    (error) => {
      if (!settled) showSnackbar({ text: messageOf(error) })
      finish()
    },
  )
  if (settled) stop()
}

/** Where a blocking Ingredient's reason is fixed. */
type BlockerFixPlace = 'link item' | 'new food' | 'foods' | 'recipe'

/** Each reason's wording, which follows the Ingredient's name, and where it is fixed. */
const BLOCKERS: Record<recipes.NutritionBlockerReason, { text: string; fix: BlockerFixPlace }> = {
  'no item': { text: "isn't linked to a Catalogue item", fix: 'link item' },
  'item gone': { text: 'is linked to a deleted Catalogue item', fix: 'recipe' },
  'no food': { text: 'has no nutrition details', fix: 'new food' },
  'no quantity': { text: 'has no quantity', fix: 'recipe' },
  // The Food form has no grams per serving field, so the fix on offer is changing the Recipe's unit.
  'no grams': { text: 'has nutrition details without grams per serving', fix: 'recipe' },
  // The Food form has no grams per tablespoon field either.
  'no grams per tbsp': { text: 'has nutrition details without grams per tablespoon', fix: 'recipe' },
  'no ml': { text: 'has nutrition details without ml per serving', fix: 'foods' },
  'unit does not convert': { text: "has a unit that can't be turned into a serving", fix: 'recipe' },
}

/** A link to the Recipe's editor that records the screen left, as the app bar's Edit does, so saving goes back to it. */
function EditRecipeLink({ href, label }: { href: string; label: string }) {
  return (
    <a
      href={href}
      class="ui-button ui-button--text"
      aria-label={label}
      onClick={(event) => {
        if (!isPlainClick(event)) return
        event.preventDefault()
        navigate(href)
      }}
    >
      Edit Recipe
    </a>
  )
}

/** The link to where a blocking Ingredient's reason can be fixed. */
function BlockerFix({ blocker, recipeId, recipe, editHref }: { blocker: recipes.NutritionBlocker; recipeId: RecipeId; recipe: recipes.Recipe; editHref: string }) {
  const name = blocker.ingredient.name.trim()
  const index = recipe.ingredients.indexOf(blocker.ingredient)
  const { fix } = BLOCKERS[blocker.reason]
  if (fix === 'link item' && name !== '' && index >= 0) {
    return (
      <CatalogueHandOff href={addToCatalogueHref(recipeId, index, name)} aria-label={`Link ${name} to a Catalogue item`}>
        Add to Catalogue
      </CatalogueHandOff>
    )
  }
  if (fix === 'new food') {
    return (
      <a href={`${nutritionUrl()}#/foods/new`} class="ui-button ui-button--text" aria-label={`Add nutrition details for ${name}`}>
        Add in Nutrition
      </a>
    )
  }
  if (fix === 'foods') {
    return (
      <a href={`${nutritionUrl()}#/foods`} class="ui-button ui-button--text" aria-label={`Open Nutrition's Foods for ${name}`}>
        Open Foods
      </a>
    )
  }
  return <EditRecipeLink href={editHref} label={`Edit the Recipe for ${name}`} />
}

/** The Recipe's Nutrition per Serving and where it comes from, or, folded away, the reasons it cannot be worked out. */
function NutritionSection({ shown, recipeId, recipe, editHref }: { shown: recipes.ShownNutrition; recipeId: RecipeId; recipe: recipes.Recipe; editHref: string }) {
  if (shown.from === 'none') {
    if (shown.blockers.length === 0 && !shown.servingsMissing) return null
    const count = shown.blockers.length
    const summary =
      count === 0
        ? "Nutrition isn't available yet: the Recipe has no Servings"
        : `Nutrition isn't available yet for ${count} ${count === 1 ? 'ingredient' : 'ingredients'}`
    return (
      <section class="recipe-nutrition">
        <SectionHeading level={2}>Nutrition</SectionHeading>
        <details class="recipe-nutrition__missing">
          <summary>{summary}</summary>
          <ul>
            {shown.servingsMissing && (
              <li>
                The Recipe has no Servings{' '}
                <EditRecipeLink href={editHref} label="Edit the Recipe to add Servings" />
              </li>
            )}
            {shown.blockers.map((blocker, index) => (
              <li key={index}>
                {blocker.ingredient.name} {BLOCKERS[blocker.reason].text}{' '}
                <BlockerFix blocker={blocker} recipeId={recipeId} recipe={recipe} editHref={editHref} />
              </li>
            ))}
          </ul>
        </details>
      </section>
    )
  }
  const { kcal, proteinG, carbsG, fatG } = shown.perServing
  const note = { source: 'from the source', computed: 'from its Ingredients', estimate: 'an estimate' }[shown.from]
  return (
    <section class="recipe-nutrition">
      <SectionHeading level={2}>Nutrition</SectionHeading>
      <p>
        Per serving ({note}): {Math.round(kcal)} kcal, {Math.round(proteinG)} g protein, {Math.round(carbsG)} g carbs, {Math.round(fatG)} g fat
      </p>
    </section>
  )
}

/**
 * The Log link into the Nutrition app, which logs the Recipe in fractional Servings. A Recipe with no Servings
 * asks for them first and saves them on the Recipe before going on. `href` is built from the Nutrition the Recipe
 * shows now, so it follows the Recipe as the saved Servings change what it shows: the form goes on once the Recipe
 * has its Servings, without waiting for the server, which offline answers only when the network returns.
 */
function LogRecipe({
  recipe,
  href,
  onSetServings,
  goToNutrition,
}: {
  recipe: recipes.Recipe
  href: string
  onSetServings?: (servings: number) => Promise<void>
  goToNutrition: (href: string) => void
}) {
  const [asking, setAsking] = useState(false)
  const [text, setText] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const hasServings = recipe.servings !== undefined
  useEffect(() => {
    if (saving && hasServings) goToNutrition(href)
  }, [saving, hasServings, href])
  if (hasServings && !saving) {
    return (
      <p>
        <a href={href} class="ui-button ui-button--tonal log-link">
          Log
        </a>
      </p>
    )
  }
  if (onSetServings === undefined) return null
  if (!asking) {
    return (
      <Button variant="tonal" onClick={() => setAsking(true)}>
        Log
      </Button>
    )
  }
  const servings = Number(text.trim())
  const valid = text.trim() !== '' && Number.isInteger(servings) && servings > 0
  const save = (event: Event) => {
    event.preventDefault()
    if (!valid || saving) return
    setSaving(true)
    setError(null)
    onSetServings(servings).catch((failure: unknown) => {
      setSaving(false)
      setError(messageOf(failure))
    })
  }
  return (
    <form onSubmit={save}>
      <TextField
        label="Servings"
        inputMode="numeric"
        value={text}
        onInput={(event) => setText(event.currentTarget.value)}
        error={text.trim() !== '' && !valid ? 'Enter a whole number above zero.' : undefined}
      />
      {error !== null && <AlertBanner message={error} />}
      <Button type="submit" variant="filled" disabled={!valid || saving}>
        Save and log
      </Button>
    </form>
  )
}

/** Steps in order; the numbers come from a CSS counter (screens.css), so a step's `<li>` holds the step alone. */
function StepList({ steps }: { steps: readonly string[] }) {
  return (
    <ol class="step-list">
      {steps.map((step, index) => (
        <li key={index}>{step}</li>
      ))}
    </ol>
  )
}

function IngredientLine({
  ingredient,
  catalogueHref,
  items,
  bought,
  busy,
  onMarkOut,
  onMarkAtHome,
}: {
  ingredient: recipes.Ingredient
  /** The Catalogue hand-off for an Unlinked Ingredient; absent when it has no name to hand over. */
  catalogueHref?: string
  items: ItemsById
  /** Whether the Ingredient is Bought on its Recipe, which is when an Unlinked one counts as at home. */
  bought: boolean
  busy: boolean
  onMarkOut: (marking: ItemMarking) => void
  /** Marks a running low or out Item as at home: the State it had before it was marked out here, or `enough` when that is not known. */
  onMarkAtHome: (marking: ItemMarking) => void
}) {
  const status = classifyIngredient(ingredient, items, bought)
  const flagged = flag(status)
  const item = ingredient.itemId === undefined ? undefined : items.get(ingredient.itemId)
  const detail = ingredientDetail(ingredient)
  const name = ingredient.name.trim()
  const itemId = ingredient.itemId
  const itemAction = (text: string, onClick: () => void) => (
    <Button variant="text" aria-label={`${text}: ${name}`} disabled={busy} onClick={onClick}>
      {text}
    </Button>
  )
  const marking: ItemMarking | undefined = itemId !== undefined && item !== undefined ? { itemName: item.name, itemId, previous: item.state } : undefined
  const offersHandOff = itemId === undefined && status.kind !== 'assumed' && catalogueHref !== undefined
  const action =
    status.kind === 'at home' && marking !== undefined ? (
      <>
        {itemAction('Ran out', () => onMarkOut(marking))}
        {marking.previous === 'running low' && itemAction('Have it', () => onMarkAtHome(marking))}
      </>
    ) : status.kind === 'missing' && status.reason === 'item out' && marking !== undefined ? (
      itemAction('Have it', () => onMarkAtHome(marking))
    ) : offersHandOff && catalogueHref !== undefined ? (
      <CatalogueHandOff href={catalogueHref} aria-label={`Add to Catalogue: ${name}, opens the Catalogue app`}>
        Add to Catalogue <span aria-hidden="true">↗</span>
      </CatalogueHandOff>
    ) : undefined
  return (
    <ListRow
      headline={ingredientLabel(ingredient, items)}
      supporting={detail || undefined}
      muted={status.kind === 'missing'}
      trailing={
        flagged !== null || action !== undefined ? (
          <div class="trailing-cluster">
            {flagged !== null && <FlagPill text={flagged.text} tone={flagged.tone} />}
            {action}
          </div>
        ) : undefined
      }
    />
  )
}

/** The app bar's title element, found from the article that follows the bar. Kept beside the `.recipe-view` clamp in screens.css, which relies on the same two facts. */
function barTitleOf(article: HTMLElement | null): HTMLElement | null {
  return article?.previousElementSibling?.querySelector<HTMLElement>('.shell-top-bar__title') ?? null
}

/** Whether the app bar's title is cut short, so the body has to carry the whole of it. Re-measured when the bar resizes or the fonts load. */
function useBarTitleClamped(articleRef: RefObject<HTMLElement>, title: string): boolean {
  const [clamped, setClamped] = useState(false)
  useLayoutEffect(() => {
    const barTitle = barTitleOf(articleRef.current)
    if (!barTitle) return
    const measure = () => setClamped(barTitle.scrollHeight > barTitle.clientHeight)
    measure()
    window.addEventListener('resize', measure)
    // A late font swap can rewrap the title without resizing its clamped box.
    void document.fonts?.ready.then(measure)
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measure)
    observer?.observe(barTitle)
    return () => {
      window.removeEventListener('resize', measure)
      observer?.disconnect()
    }
  }, [articleRef, title])
  return clamped
}

export function RecipeView({ recipeId, recipe, items, foods = recipes.NO_FOODS, itemsPort, editHref, cookHref, onSetWanted, onSetServings, goToNutrition = (href) => location.assign(href) }: RecipeViewProps) {
  const [inFlight, setInFlight] = useState<ReadonlySet<core.ItemId>>(new Set())
  const [failure, setFailure] = useState<string | null>(null)

  // The Undo closure outlives the render that made it, so its guard reads the writes in flight from a ref.
  const inFlightRef = useRef<ReadonlySet<core.ItemId>>(inFlight)

  const setItemState = (itemId: core.ItemId, state: core.State, then: () => void) => {
    if (inFlightRef.current.has(itemId)) return
    setFailure(null)
    inFlightRef.current = new Set(inFlightRef.current).add(itemId)
    setInFlight(inFlightRef.current)
    itemsPort
      .setItemState(itemId, state)
      .then(then, (error: unknown) => {
        setFailure(messageOf(error))
      })
      .finally(() => {
        const next = new Set(inFlightRef.current)
        next.delete(itemId)
        inFlightRef.current = next
        setInFlight(next)
      })
  }

  const [wantedPending, setWantedPending] = useState(false)
  // A write made offline reaches the local copy at once but is answered only once the connection returns, so the
  // switch frees up when the Recipe shows the new value, not only when the write settles.
  const wanted = isWanted(recipe)
  useEffect(() => setWantedPending(false), [wanted])
  // Only the latest write may free the switch when it settles; an earlier one answering late must not.
  const latestWantedWrite = useRef(0)
  const toggleWanted = () => {
    if (wantedPending) return
    setFailure(null)
    setWantedPending(true)
    const write = ++latestWantedWrite.current
    onSetWanted(!wanted)
      .catch((error: unknown) => setFailure(messageOf(error)))
      .finally(() => {
        if (write === latestWantedWrite.current) setWantedPending(false)
      })
  }

  // What each Item was marked out as in this view, while it stays out. `seenOut` is set once `items` has shown the
  // Item out; after that, any other State drops the entry, so a later out from elsewhere is not "restored" from it.
  const markedOut = useRef<Map<core.ItemId, { marking: ItemMarking; seenOut: boolean }>>(new Map())

  useEffect(() => {
    for (const [itemId, entry] of markedOut.current) {
      if (items.get(itemId)?.state === 'out') entry.seenOut = true
      else if (entry.seenOut) markedOut.current.delete(itemId)
    }
  }, [items])

  // The snackbar outlives this view, so Undo does not depend on it: it checks the Item when tapped.
  const showMarked = (itemName: string, as: 'out' | 'at home', undo: MarkingUndo) =>
    showSnackbar({ text: `${itemName} marked as ${as}`, action: { label: 'Undo', onAction: () => undoMarking(itemsPort, undo) } })

  const markOut = (marking: ItemMarking) =>
    setItemState(marking.itemId, 'out', () => {
      markedOut.current.set(marking.itemId, { marking, seenOut: false })
      showMarked(marking.itemName, 'out', { itemId: marking.itemId, set: 'out', restore: marking.previous })
    })

  // The snackbar shows one message at a time, so this replaces any "marked as out" Undo.
  const markAtHome = (marking: ItemMarking) => {
    const entry = markedOut.current.get(marking.itemId)
    const restoredTo = entry?.marking.previous ?? 'enough'
    // Undoing back to out brings back what the Item was marked out as, so the next "Have it" restores it again.
    const remember = entry === undefined || marking.previous !== 'out' ? undefined : () => void markedOut.current.set(marking.itemId, { marking: entry.marking, seenOut: false })
    const forget = () => void markedOut.current.delete(marking.itemId)
    setItemState(marking.itemId, restoredTo, () => {
      markedOut.current.delete(marking.itemId)
      showMarked(marking.itemName, 'at home', { itemId: marking.itemId, set: restoredTo, restore: marking.previous, onRestore: remember, onRefused: forget })
    })
  }

  const articleRef = useRef<HTMLElement | null>(null)
  const titleClamped = useBarTitleClamped(articleRef, recipe.title)

  const shown = foods === null ? null : recipes.shownNutrition(recipe, items, foods)
  const resuming = hasTicks(readTicks(recipeId, recipe))
  const nothingToCook = recipe.ingredients.length === 0 && recipe.prepSteps.length === 0 && recipe.steps.length === 0
  const host = recipe.sourceUrl === undefined ? undefined : sourceHost(recipe.sourceUrl)

  return (
    <TopAppBar title={recipe.title}>
      <article class="screen recipe-view" ref={articleRef}>
        {titleClamped && (
          <p class="recipe-title" aria-hidden="true">
            {recipe.title}
          </p>
        )}
        <BackButton fallback={HOME_HREF} />
        <TopAppBarActions>
          <Button variant="text" onClick={() => navigate(editHref)}>
            Edit
          </Button>
        </TopAppBarActions>
        {failure !== null && <AlertBanner message={failure} />}
        {nothingToCook ? (
          <section class="recipe-empty">
            <p>No ingredients or steps yet</p>
            <Button variant="tonal" onClick={() => navigate(editHref)}>
              Edit Recipe
            </Button>
          </section>
        ) : (
          <Button variant="filled" onClick={() => navigate(cookHref)}>
            {resuming ? 'Resume cooking' : 'Cook'}
          </Button>
        )}
        <Switch
          label="Want to make"
          checked={wanted}
          disabled={wantedPending}
          onChange={toggleWanted}
        />
        {recipe.servings !== undefined && <p>Servings: {recipe.servings}</p>}
        {recipe.sourceUrl !== undefined && (
          <p>
            <a
              href={recipe.sourceUrl}
              target="_blank"
              rel="noopener"
              class="ui-button ui-button--text source-link"
              aria-label={`Source, ${host}, opens in a new tab`}
            >
              {host} <span aria-hidden="true">↗</span>
            </a>
          </p>
        )}
        {shown !== null && shown.from !== 'none' && (
          <LogRecipe recipe={recipe} href={logRecipeHref({ name: recipe.title, perServing: shown.perServing, estimated: shown.from === 'estimate' })} onSetServings={onSetServings} goToNutrition={goToNutrition} />
        )}
        {recipe.ingredients.length > 0 && (
          <section>
            <SectionHeading level={2}>Ingredients</SectionHeading>
            <ul>
              {recipe.ingredients.map((ingredient, index) => (
                <IngredientLine
                  key={index}
                  ingredient={ingredient}
                  catalogueHref={ingredient.name.trim() === '' ? undefined : addToCatalogueHref(recipeId, index, ingredient.name.trim())}
                  items={items}
                  bought={isBought(recipe, ingredient.name)}
                  busy={ingredient.itemId !== undefined && inFlight.has(ingredient.itemId)}
                  onMarkOut={markOut}
                  onMarkAtHome={markAtHome}
                />
              ))}
            </ul>
          </section>
        )}
        {recipe.prepSteps.length > 0 && (
          <section>
            <SectionHeading level={2}>Prep Steps</SectionHeading>
            <StepList steps={recipe.prepSteps} />
          </section>
        )}
        {recipe.steps.length > 0 && (
          <section>
            <SectionHeading level={2}>Steps</SectionHeading>
            <StepList steps={recipe.steps} />
          </section>
        )}
        {shown !== null && <NutritionSection shown={shown} recipeId={recipeId} recipe={recipe} editHref={editHref} />}
        {recipe.notes !== undefined && (
          <section>
            <SectionHeading level={2}>Notes</SectionHeading>
            <p>{recipe.notes}</p>
          </section>
        )}
      </article>
    </TopAppBar>
  )
}

/** The host of a Recipe's Source URL; the URL as written when it does not parse. */
function sourceHost(sourceUrl: string): string {
  try {
    return new URL(sourceUrl).host
  } catch {
    return sourceUrl
  }
}

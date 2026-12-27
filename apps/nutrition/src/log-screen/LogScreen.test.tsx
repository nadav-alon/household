import { act, fireEvent, screen, waitFor, within } from '@testing-library/preact'
import { SnackbarHost } from 'household-ui/ui/Snackbar.tsx'
import { resetSnackbar } from 'household-ui/testing/snackbar.ts'
import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { core, nutrition } from 'data-platform'
import { day, dayEnd, dayStart, type Day } from '../day.ts'
import { fakeFoods } from '../foods/fake-foods.ts'
import { fakeItems } from '../items/fake-items.ts'
import type { ItemState } from '../items/items.ts'
import { listed } from '../items/items.contract.ts'
import type { FoodFields, Foods, SavedFood } from '../foods/foods.ts'
import { fakeRecipes } from '../recipes/fake-recipes.ts'
import { fakeLogStore } from '../log/fake-log-store.ts'
import type { LogEntry, LogStore } from '../log/log-store.ts'
import { quickToast, schnitzel } from '../log/log-store.contract.ts'
import { parseEstimateLink, type EstimateLink } from '../estimate-link.ts'
import { expectOneBackInAppBar, renderInAppBar } from '../test/render-in-app-bar.tsx'
import { cssRule, matchesWideRule } from '../test/css-rule.ts'
import { expectKitCheckbox } from '../test/kit-checkbox.ts'
import { expectMealType, expectMealTypeFills, pickMealType } from '../test/meal-type-field.ts'
import { clearKitSearchBar, expectKitSearchBar } from '../test/kit-search-bar.ts'
import type { ProductLookup } from '../open-food-facts/open-food-facts.ts'
import { chooseInDiscardDialog, discardDialog, noDialogOpen } from '../test/discard-dialog.ts'
import { closingTheTabIsWarned } from '../test/unload-warning.ts'
import { LogScreen } from './LogScreen.tsx'

const { grams, kcal } = nutrition

const schnitzelFields: FoodFields = {
  name: 'Schnitzel plate',
  place: 'Canteen',
  servingLabel: '1 plate',
  perServing: { kcal: kcal(500), proteinG: grams(30), carbsG: grams(50), fatG: grams(20) },
  estimated: false,
}

beforeEach(() => {
  // A step entry left by an earlier test would count as the current test's own.
  history.replaceState(null, '', location.href)
  resetSnackbar()
})

const TODAY = day('2026-03-10')
const NOW = new Date(2026, 2, 10, 13, 5)

/** Renders the screen over fakes; the Food is added first and the log holds an entry for it, so it is a Recent. */
async function setup({
  withRecents = true,
  viewed = TODAY,
  extraEntries = [],
  foodEstimated = false,
  now = NOW,
  lookUpProduct,
  newItem,
  onAddToCatalogue,
  holdItems = false,
  onNewItemStarted,
}: { holdItems?: boolean; onNewItemStarted?: () => void; onAddToCatalogue?: (barcode: core.Barcode) => void; newItem?: core.ItemId; lookUpProduct?: ProductLookup; now?: Date; withRecents?: boolean; foodEstimated?: boolean; viewed?: Day; extraEntries?: readonly Parameters<LogStore['create']>[0][] } = {}) {
  const foods: Foods = fakeFoods()
  const log: LogStore = fakeLogStore()
  const items = fakeItems()
  if (holdItems) items.hold()
  const foodId = await foods.add({ ...schnitzelFields, estimated: foodEstimated })
  if (withRecents) {
    await log.create({ ...schnitzel, source: { kind: 'food', foodId } })
    await log.create(quickToast)
    for (const extra of extraEntries) await log.create(extra)
  }
  const onDone = vi.fn()
  const view = renderInAppBar(
    <>
      <LogScreen recipes={fakeRecipes()} log={log} foods={foods} items={items} day={viewed} now={now} onDone={onDone} lookUpProduct={lookUpProduct} newItem={newItem} onNewItemStarted={onNewItemStarted} onAddToCatalogue={onAddToCatalogue} />
      <SnackbarHost />
    </>,
  )
  return { foods, items, log, foodId, onDone, ...view }
}

describe('LogScreen Recents', () => {
  it('lists Recents, Foods and Quick Entries alike', async () => {
    await setup()
    const recentsSection = await screen.findByRole('region', { name: 'Recents' })
    expect(await within(recentsSection).findByText('Schnitzel plate')).toBeInTheDocument()
    expect(within(recentsSection).getByText('Toast')).toBeInTheDocument()
  })

  it('puts what was logged under the Meal Type of the current time first', async () => {
    const orderAt = async (now: Date) => {
      const { unmount } = await setup({ now })
      const recentsSection = await screen.findByRole('region', { name: 'Recents' })
      await within(recentsSection).findByText('Schnitzel plate')
      const names = within(recentsSection).getAllByRole('listitem').map((row) => row.textContent ?? '')
      unmount()
      return names
    }
    const indexIn = (names: readonly string[], text: string) => names.findIndex((n) => n.includes(text))
    const lunchtime = await orderAt(NOW)
    expect(indexIn(lunchtime, 'Schnitzel plate')).toBeLessThan(indexIn(lunchtime, 'Toast'))
    const morning = await orderAt(new Date(2026, 2, 10, 8, 0))
    expect(indexIn(morning, 'Toast')).toBeLessThan(indexIn(morning, 'Schnitzel plate'))
  })
})

describe('LogScreen with nothing typed', () => {
  it('lists a Food never logged under Recents, by name after the logged ones, and picking it opens the confirm step', async () => {
    const { foods } = await setup()
    await foods.add({ ...schnitzelFields, name: 'Lentil soup', place: 'Home' })
    await foods.add({ ...schnitzelFields, name: 'Apple', place: 'Home' })
    const recentsSection = await screen.findByRole('region', { name: 'Recents' })
    await within(recentsSection).findByText('Lentil soup')
    const names = within(recentsSection)
      .getAllByRole('listitem')
      .map((row) => row.textContent ?? '')
    const indexOf = (text: string) => names.findIndex((n) => n.includes(text))
    expect(indexOf('Apple')).toBeLessThan(indexOf('Lentil soup'))
    expect(indexOf('Schnitzel plate')).toBeLessThan(indexOf('Apple'))
    expect(indexOf('Toast')).toBeLessThan(indexOf('Apple'))
    expect(within(recentsSection).queryByRole('button', { name: 'Log Lentil soup now' })).toBeNull()
    expect(within(recentsSection).getByRole('button', { name: 'Log Schnitzel plate now' })).toBeInTheDocument()
    expect(within(recentsSection).getAllByText('Schnitzel plate')).toHaveLength(1)
    fireEvent.click(within(recentsSection).getByText('Lentil soup'))
    expect(await screen.findByRole('heading', { name: 'Lentil soup', level: 2 })).toBeInTheDocument()
  })

  it('still filters when typing', async () => {
    const { foods } = await setup()
    await foods.add({ ...schnitzelFields, name: 'Lentil soup', place: 'Home' })
    await foods.add({ ...schnitzelFields, name: 'Apple', place: 'Home' })
    await screen.findByText('Lentil soup')
    fireEvent.input(screen.getByLabelText('Search foods'), { target: { value: 'soup' } })
    const found = await screen.findByRole('region', { name: 'Foods' })
    expect(within(found).getByText('Lentil soup')).toBeInTheDocument()
    expect(within(found).queryByText('Schnitzel plate')).toBeNull()
    expect(within(found).queryByText('Apple')).toBeNull()
  })

  it('lists a Food under Recents when nothing has been logged', async () => {
    await setup({ withRecents: false })
    const recentsSection = await screen.findByRole('region', { name: 'Recents' })
    expect(within(recentsSection).getByRole('heading', { name: 'Recents', level: 3 })).toBeInTheDocument()
    expect(await within(recentsSection).findByText('Schnitzel plate')).toBeInTheDocument()
  })
})

describe('LogScreen Recents, beyond the list', () => {
  it('puts the search field above Recents, and Food results replace Recents while a query is typed', async () => {
    await setup()
    const search = screen.getByLabelText('Search foods')
    const recentsSection = await screen.findByRole('region', { name: 'Recents' })
    expect(search.compareDocumentPosition(recentsSection) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    fireEvent.input(search, { target: { value: 'schnitzel' } })
    expect(await screen.findByRole('region', { name: 'Foods' })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Recents' })).toBeNull()
  })

  it('keeps the Recents heading an h3', async () => {
    await setup()
    expect(await screen.findByRole('heading', { name: 'Recents', level: 3 })).toBeInTheDocument()
  })

  it('keeps the Foods search heading an h3', async () => {
    await setup()
    fireEvent.input(screen.getByLabelText('Search foods'), { target: { value: 'schnitzel' } })
    expect(await screen.findByRole('heading', { name: 'Foods', level: 3 })).toBeInTheDocument()
  })

  it('keeps the confirm step Food name an h2', async () => {
    await setup()
    fireEvent.click(await screen.findByRole('button', { name: /^(?!Log ).*Schnitzel plate/ }))
    expect(await screen.findByRole('heading', { name: 'Schnitzel plate', level: 2 })).toBeInTheDocument()
  })

  it('keeps the Quick entry title an h2', async () => {
    await setup()
    fireEvent.click(await screen.findByRole('button', { name: 'Quick entry' }))
    expect(await screen.findByRole('heading', { name: 'Quick entry', level: 2 })).toBeInTheDocument()
  })

  it('shows no Recents heading when there are no Foods and nothing logged', async () => {
    renderInAppBar(<LogScreen recipes={fakeRecipes()} log={fakeLogStore()} foods={fakeFoods()} items={fakeItems()} day={TODAY} now={NOW} onDone={vi.fn()} />)
    await screen.findByLabelText('Search foods')
    expect(screen.queryByText('Recents')).toBeNull()
  })

  it('aligns both Quick entry buttons to the end on wide windows', async () => {
    await setup({ withRecents: false })
    expect(matchesWideRule(screen.getByRole('button', { name: 'Quick entry' }))).toBe(true)
    fireEvent.input(screen.getByLabelText('Search foods'), { target: { value: 'Pizza slice' } })
    expect(matchesWideRule(await screen.findByRole('button', { name: /Quick entry for/ }))).toBe(true)
  })

  it('offers a Quick Entry with the typed name prefilled when no Food matches', async () => {
    await setup({ withRecents: false })
    fireEvent.input(screen.getByLabelText('Search foods'), { target: { value: 'Pizza slice' } })
    fireEvent.click(await screen.findByRole('button', { name: /Quick entry for/ }))
    expect(screen.getByLabelText('Name')).toHaveValue('Pizza slice')
  })

  it('leaves a soft-deleted Food out of Recents and of search', async () => {
    const { foods, foodId } = await setup()
    await foods.softDelete(foodId)
    expect(within(await screen.findByRole('region', { name: 'Recents' })).queryByText('Schnitzel plate')).toBeNull()
    fireEvent.input(screen.getByLabelText('Search foods'), { target: { value: 'schnitzel' } })
    expect(await screen.findByText('No foods match.')).toHaveClass('supporting-text')
  })

  it('shows a failure to watch the Foods', async () => {
    const foods = fakeFoods()
    vi.spyOn(foods, 'watch').mockImplementation((_listener, onError) => {
      onError?.(new Error('foods offline'))
      return () => {}
    })
    renderInAppBar(<LogScreen recipes={fakeRecipes()} log={fakeLogStore()} foods={foods} items={fakeItems()} day={TODAY} now={NOW} onDone={vi.fn()} />)
    expect(await screen.findByRole('alert')).toHaveTextContent('foods offline')
  })

  it('shows a failure to load Recents', async () => {
    const log = fakeLogStore()
    vi.spyOn(log, 'recent').mockRejectedValue(new Error('recents offline'))
    renderInAppBar(<LogScreen recipes={fakeRecipes()} log={log} foods={fakeFoods()} items={fakeItems()} day={TODAY} now={NOW} onDone={vi.fn()} />)
    expect(await screen.findByRole('alert')).toHaveTextContent('recents offline')
  })
})

describe('LogScreen clearance for the relog snackbar', () => {
  it('pads the Log screen by the snackbar offset above the bar plus its height while it has a message, and only then', () => {
    const rule = cssRule('body:has(.ui-snackbar:not(:empty)) .log-screen')
    expect(rule).toContain('--snackbar-height: 4rem')
    expect(rule).toContain('padding-block-end: calc(var(--md-sys-spacing-4) + var(--snackbar-height))')
    // The body already clears the navigation, so the bar's clearance is not counted again.
    expect(rule).not.toContain('--shell-bottom-clearance')
    expect(() => cssRule('.log-screen')).toThrow()
  })
})

describe('LogScreen confirm step rhythm', () => {
  it('keeps no browser-default margin on paragraphs inside a screen, so the serving line sits one 16dp gap from its neighbours', () => {
    expect(cssRule('.screen p')).toMatch(/margin:\s*0\s*;/)
  })

  it('clears whatever sits above the Servings field 8dp more, so its overhanging floating label ends up 16dp below', () => {
    expect(cssRule('.log-confirm form')).toContain('margin-block-start: var(--md-sys-spacing-2)')
    expect(() => cssRule('.log-confirm .nutrition-grid')).toThrow()
  })
})

describe('LogScreen no-match spacing', () => {
  it('lays the Foods section out as a column with an 8dp gap, and 8dp more before the Quick entry button, so it sits 16dp below the message', () => {
    const rule = cssRule('.log-foods')
    expect(rule).toContain('flex-direction: column')
    expect(rule).toContain('gap: var(--md-sys-spacing-2)')
    expect(cssRule('.log-foods > .ui-button')).toContain('margin-block-start: var(--md-sys-spacing-2)')
  })

  it('keeps Quick entry hugging its label on a phone, not stretched across the column', () => {
    expect(cssRule('.log-foods > .ui-button')).toContain('align-self: flex-start')
  })
})

describe('LogScreen rows', () => {
  it('shows place · kcal · protein and the Estimated mark on Recents and on results, telling same-named Foods apart', async () => {
    const { foods } = await setup()
    await foods.add({ ...schnitzelFields, place: 'Home', perServing: { ...schnitzelFields.perServing, kcal: kcal(420) }, estimated: true })
    const recentsSection = await screen.findByRole('region', { name: 'Recents' })
    expect(within(recentsSection).getByText('Canteen · 500 kcal · 30 g protein')).toBeInTheDocument()
    expect(within(recentsSection).getByText('180 kcal · 6 g protein')).toBeInTheDocument()

    fireEvent.input(screen.getByLabelText('Search foods'), { target: { value: 'schnitzel' } })
    const found = await screen.findByRole('region', { name: 'Foods' })
    expect(within(found).getByText('Canteen · 500 kcal · 30 g protein')).toBeInTheDocument()
    expect(within(found).getByText('Home · 420 kcal · 30 g protein')).toBeInTheDocument()
    expect(within(found).getAllByText('Estimated')).toHaveLength(1)
  })

  it('shows just kcal · protein on a search result whose Food has no place', async () => {
    const { foods } = await setup()
    const { place: _place, ...noPlace } = schnitzelFields
    await foods.add({ ...noPlace, name: 'Schnitzel wrap', perServing: { ...noPlace.perServing, kcal: kcal(350) } })
    fireEvent.input(screen.getByLabelText('Search foods'), { target: { value: 'wrap' } })
    const found = await screen.findByRole('region', { name: 'Foods' })
    expect(within(found).getByText('350 kcal · 30 g protein')).toBeInTheDocument()
  })

  it('marks an Estimated Quick Entry Recent', async () => {
    await setup({ extraEntries: [{ ...quickToast, name: 'Guess', estimated: true }] })
    const recentsSection = await screen.findByRole('region', { name: 'Recents' })
    expect(within(recentsSection).getAllByText('Estimated')).toHaveLength(1)
  })

  it('sets the Estimated mark in label-small on-surface-variant', async () => {
    await setup({ extraEntries: [{ ...quickToast, name: 'Guess', estimated: true }] })
    const recentsSection = await screen.findByRole('region', { name: 'Recents' })
    expect(within(recentsSection).getByText('Estimated')).toHaveClass('estimated-mark')
    const rule = cssRule('.estimated-mark')
    expect(rule).toContain('color: var(--md-sys-color-on-surface-variant)')
    expect(rule).toContain('var(--md-sys-typescale-label-small-size)')
    expect(rule).toContain('var(--md-sys-typescale-label-small-line-height)')
    expect(rule).toContain('var(--md-sys-typescale-label-small-weight)')
    expect(rule).toContain('var(--md-sys-typescale-label-small-tracking)')
  })
})

describe('LogScreen search', () => {
  it('filters live Foods by name and by place as the Member types', async () => {
    const { foods } = await setup({ withRecents: false })
    await foods.add({ ...schnitzelFields, name: 'Lentil soup', place: 'Home' })
    const search = screen.getByLabelText('Search foods')

    fireEvent.input(search, { target: { value: 'SOUP' } })
    const found = await screen.findByRole('region', { name: 'Foods' })
    expect(within(found).getByText('Lentil soup')).toBeInTheDocument()
    expect(within(found).queryByText('Schnitzel plate')).toBeNull()

    fireEvent.input(search, { target: { value: 'canteen' } })
    expect(within(screen.getByRole('region', { name: 'Foods' })).getByText('Schnitzel plate')).toBeInTheDocument()
    expect(screen.queryByText('Lentil soup')).toBeNull()

    fireEvent.input(search, { target: { value: 'pizza' } })
    const none = screen.getByRole('region', { name: 'Foods' })
    expect(within(none).getByText('No foods match.')).toBeInTheDocument()
    expect(within(none).getByRole('button', { name: 'Quick entry for “pizza”' })).toBeInTheDocument()
  })

  it('opens Quick Entry with the trimmed query even when Foods match', async () => {
    await setup({ withRecents: false })
    fireEvent.input(screen.getByLabelText('Search foods'), { target: { value: ' schnitzel ' } })
    const found = await screen.findByRole('region', { name: 'Foods' })
    expect(within(found).getByText('Schnitzel plate')).toBeInTheDocument()
    const button = within(found).getByRole('button', { name: 'Quick entry for “schnitzel”' })
    expect(within(found).getByText('Schnitzel plate').compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    fireEvent.click(button)
    expect(screen.getByLabelText('Name')).toHaveValue('schnitzel')
  })

  it('searches through the kit search bar, and clearing it restores Recents', async () => {
    await setup()
    await screen.findByRole('region', { name: 'Recents' })
    const search = screen.getByLabelText('Search foods')
    expectKitSearchBar(search)
    fireEvent.input(search, { target: { value: 'schnitzel' } })
    expect(screen.queryByRole('region', { name: 'Recents' })).toBeNull()
    expect(within(screen.getByRole('region', { name: 'Foods' })).getByText('Schnitzel plate')).toBeInTheDocument()
    clearKitSearchBar()
    expect(search).toHaveValue('')
    expect(await screen.findByRole('region', { name: 'Recents' })).toBeInTheDocument()
  })

  it('follows Foods added while searching', async () => {
    const { foods } = await setup({ withRecents: false })
    fireEvent.input(screen.getByLabelText('Search foods'), { target: { value: 'soup' } })
    await foods.add({ ...schnitzelFields, name: 'Lentil soup' })
    expect(await screen.findByText('Lentil soup')).toBeInTheDocument()
  })
})

/** The live entries on `viewed`, read once. */
function entriesOn(log: LogStore, viewed: Day) {
  let latest: readonly LogEntry[] = []
  log.watchDay(dayStart(viewed), dayEnd(viewed), (entries) => (latest = entries))()
  return latest
}

describe('LogScreen confirm step', () => {
  it('has the Meal Type segments fill the form column', async () => {
    await setup()
    fireEvent.click(await screen.findByRole('button', { name: /^(?!Log ).*Schnitzel plate/ }))

    expectMealTypeFills()
  })

  it('logs a Recent Food as per-Serving Nutrition × servings, with the guessed Meal Type, and returns to the Day', async () => {
    const { log, foodId, onDone } = await setup()
    fireEvent.click(await screen.findByRole('button', { name: /^(?!Log ).*Schnitzel plate/ }))

    expect(screen.getByLabelText('Servings')).toHaveValue(1)
    expectMealType('Lunch')
    expect(screen.getByLabelText('Eaten at')).toHaveValue('2026-03-10T13:05')

    fireEvent.input(screen.getByLabelText('Servings'), { target: { value: '1.5' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onDone).toHaveBeenCalled())

    const logged = entriesOn(log, TODAY).find((entry) => entry.eatenAt.getTime() === NOW.getTime())
    expect(logged).toMatchObject({
      name: 'Schnitzel plate',
      source: { kind: 'food', foodId },
      servings: 1.5,
      mealType: 'lunch',
      nutrition: { kcal: 750, proteinG: 45, carbsG: 75, fatG: 30 },
    })
  })

  it('shows kcal and macros for the chosen Servings, following the Servings field', async () => {
    await setup()
    fireEvent.click(await screen.findByRole('button', { name: /^(?!Log ).*Schnitzel plate/ }))
    const summary = screen.getByLabelText('Nutrition for these servings')
    expect(summary).toHaveClass('nutrition-grid')
    const facts = () =>
      [...summary.querySelectorAll('div')].map((row) => [row.querySelector('dt')?.textContent, row.querySelector('dd')?.textContent])
    expect(facts()).toEqual([['Calories', '500 kcal'], ['Protein', '30 g'], ['Carbs', '50 g'], ['Fat', '20 g']])
    fireEvent.input(screen.getByLabelText('Servings'), { target: { value: '1.5' } })
    expect(facts()).toEqual([['Calories', '750 kcal'], ['Protein', '45 g'], ['Carbs', '75 g'], ['Fat', '30 g']])
  })

  it('keeps showing kcal and macros for the Servings while the eaten time is cleared', async () => {
    await setup()
    fireEvent.click(await screen.findByRole('button', { name: /^(?!Log ).*Schnitzel plate/ }))
    fireEvent.input(screen.getByLabelText('Eaten at'), { target: { value: '' } })
    expect(within(screen.getByLabelText('Nutrition for these servings')).getByText('500 kcal')).toBeInTheDocument()
  })

  it('logging an Estimated Food stores estimated on the entry', async () => {
    const { foods, log, onDone } = await setup({ withRecents: false })
    await foods.add({ ...schnitzelFields, name: 'Stew', estimated: true })
    fireEvent.input(screen.getByLabelText('Search foods'), { target: { value: 'stew' } })
    fireEvent.click(await screen.findByRole('button', { name: /Stew/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1))
    expect(entriesOn(log, TODAY)[0]).toMatchObject({ name: 'Stew', source: { kind: 'food' }, estimated: true })
  })

  it('logging a Food that is not Estimated stores no estimated flag', async () => {
    const { log, onDone } = await setup()
    fireEvent.click(await screen.findByRole('button', { name: /^(?!Log ).*Schnitzel plate/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onDone).toHaveBeenCalled())
    const logged = entriesOn(log, TODAY).find((entry) => entry.eatenAt.getTime() === NOW.getTime())
    expect(logged).not.toHaveProperty('estimated')
  })

  it('guards against re-deriving the mark from the Food: a corrected Food leaves the entry Estimated', async () => {
    const { foods, log, onDone } = await setup({ withRecents: false })
    const id = await foods.add({ ...schnitzelFields, name: 'Stew', estimated: true })
    fireEvent.input(screen.getByLabelText('Search foods'), { target: { value: 'stew' } })
    fireEvent.click(await screen.findByRole('button', { name: /Stew/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1))
    // The entry is a snapshot; this fails only if the mark is ever read back from the Food instead of stored on the entry.
    await foods.edit(id, { estimated: false })
    expect(entriesOn(log, TODAY)[0]).toMatchObject({ estimated: true })
  })

  it('acknowledges a confirm-step save with the relog snackbar, and Undo takes the entry back', async () => {
    const { log, onDone } = await setup()
    fireEvent.click(await screen.findByRole('button', { name: /^(?!Log ).*Schnitzel plate/ }))
    pickMealType('Dinner')
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onDone).toHaveBeenCalled())
    expect(await screen.findByText('Logged Schnitzel plate to Dinner')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    await waitFor(() => expect(entriesOn(log, TODAY).filter((entry) => entry.eatenAt.getTime() === NOW.getTime())).toHaveLength(0))
  })

  it('reports a failed Undo of a confirm-step save on the snackbar', async () => {
    const { log, onDone } = await setup()
    vi.spyOn(log, 'softDelete').mockRejectedValue(new Error('offline'))
    fireEvent.click(await screen.findByRole('button', { name: /^(?!Log ).*Schnitzel plate/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onDone).toHaveBeenCalled())
    fireEvent.click(await screen.findByRole('button', { name: 'Undo' }))
    expect(await screen.findByText('offline')).toBeInTheDocument()
  })

  it('logs a Food found by search', async () => {
    const { log, onDone } = await setup({ withRecents: false })
    fireEvent.input(screen.getByLabelText('Search foods'), { target: { value: 'canteen' } })
    fireEvent.click(await screen.findByRole('button', { name: /^(?!Log ).*Schnitzel plate/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onDone).toHaveBeenCalled())
    expect(entriesOn(log, TODAY).map((entry) => entry.name)).toEqual(['Schnitzel plate'])
  })

  it('logging a Food without grams per Serving writes none onto the entry', async () => {
    const { log, onDone } = await setup()
    fireEvent.click(await screen.findByRole('button', { name: /^(?!Log ).*Schnitzel plate/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onDone).toHaveBeenCalled())
    expect(entriesOn(log, TODAY).find((entry) => entry.name === 'Schnitzel plate')).not.toHaveProperty('gramsPerServing')
  })

  it('logging a Drink Food snapshots its ml per Serving onto the entry', async () => {
    const { foods, log, onDone } = await setup()
    await foods.add({ ...schnitzelFields, name: 'Cola', place: undefined, mlPerServing: nutrition.milliliters(330) })
    fireEvent.click(await screen.findByRole('button', { name: /^(?!Log ).*Cola/ }))
    fireEvent.input(screen.getByLabelText('Servings'), { target: { value: '2' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onDone).toHaveBeenCalled())
    const logged = entriesOn(log, TODAY).find((entry) => entry.name === 'Cola')
    expect(logged).toMatchObject({ source: { kind: 'food' }, servings: 2, mlPerServing: 330 })
  })

  it('logging 150 g of a Food with grams per Serving logs 150 ÷ grams-per-Serving Servings and their Nutrition', async () => {
    const { foods, log, onDone } = await setup()
    await foods.add({ ...schnitzelFields, name: 'Rice', place: undefined, gramsPerServing: nutrition.positiveGrams(200) })
    fireEvent.click(await screen.findByRole('button', { name: /^(?!Log ).*Rice/ }))
    fireEvent.input(screen.getByLabelText('Grams'), { target: { value: '150' } })
    expect(screen.getByLabelText('Servings')).toHaveValue(0.75)
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onDone).toHaveBeenCalled())
    const logged = entriesOn(log, TODAY).find((entry) => entry.name === 'Rice')
    expect(logged).toMatchObject({ servings: 0.75, nutrition: { kcal: 375 }, gramsPerServing: 200 })
  })

  it('keeps the Grams typed as typed, through an intermediate 0, and logs the exact quotient', async () => {
    const { foods, log, onDone } = await setup()
    await foods.add({ ...schnitzelFields, name: 'Rice', place: undefined, gramsPerServing: nutrition.positiveGrams(300) })
    fireEvent.click(await screen.findByRole('button', { name: /^(?!Log ).*Rice/ }))
    const grams = screen.getByLabelText('Grams')
    fireEvent.input(grams, { target: { value: '0' } })
    expect(grams).toHaveValue(0)
    expect(screen.queryByText('Servings must be a positive number.')).toBeNull()
    fireEvent.input(grams, { target: { value: '100' } })
    expect(grams).toHaveValue(100)
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onDone).toHaveBeenCalled())
    expect(entriesOn(log, TODAY).find((entry) => entry.name === 'Rice')?.servings).toBe(100 / 300)
  })

  it('offers Servings only for a Food without grams per Serving', async () => {
    await setup()
    fireEvent.click(await screen.findByRole('button', { name: /^(?!Log ).*Schnitzel plate/ }))
    expect(screen.getByLabelText('Servings')).toBeInTheDocument()
    expect(screen.queryByLabelText('Grams')).toBeNull()
  })

  it('logging a Quick Entry Recent again makes a new Quick Entry with the same name and Nutrition', async () => {
    const { log, onDone } = await setup()
    fireEvent.click(await screen.findByRole('button', { name: /^(?!Log ).*Toast/ }))
    fireEvent.input(screen.getByLabelText('Servings'), { target: { value: '2' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onDone).toHaveBeenCalled())
    const logged = entriesOn(log, TODAY).find((entry) => entry.eatenAt.getTime() === NOW.getTime())
    expect(logged).toMatchObject({ name: 'Toast', source: { kind: 'quick' }, servings: 2, nutrition: { kcal: 360 } })
  })

  it('logging a Quick Entry drink Recent again keeps its ml per Serving', async () => {
    const { log, onDone } = await setup({ extraEntries: [{ ...quickToast, name: 'Juice', mlPerServing: nutrition.milliliters(250) }] })
    fireEvent.click(await screen.findByRole('button', { name: /^(?!Log ).*Juice/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onDone).toHaveBeenCalled())
    const logged = entriesOn(log, TODAY).find((entry) => entry.name === 'Juice' && entry.eatenAt.getTime() === NOW.getTime())
    expect(logged).toMatchObject({ mlPerServing: 250 })
  })

  it('logging an Estimated Quick Entry Recent again keeps it Estimated', async () => {
    const { log, onDone } = await setup({ extraEntries: [{ ...quickToast, name: 'Guess', estimated: true }] })
    fireEvent.click(await screen.findByRole('button', { name: /^(?!Log ).*Guess/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onDone).toHaveBeenCalled())
    const logged = entriesOn(log, TODAY).find((entry) => entry.name === 'Guess' && entry.eatenAt.getTime() === NOW.getTime())
    expect(logged).toMatchObject({ estimated: true })
  })

  it('logging a non-Estimated Quick Entry Recent again stores no Estimated flag', async () => {
    const { log, onDone } = await setup()
    fireEvent.click(await screen.findByRole('button', { name: /^(?!Log ).*Toast/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onDone).toHaveBeenCalled())
    const logged = entriesOn(log, TODAY).find((entry) => entry.name === 'Toast' && entry.eatenAt.getTime() === NOW.getTime())
    expect(logged).toMatchObject({ name: 'Toast' })
    expect(logged).not.toHaveProperty('estimated')
  })

  it('guesses the Meal Type from the eaten time until the Member picks one', async () => {
    await setup()
    fireEvent.click(await screen.findByRole('button', { name: /^(?!Log ).*Schnitzel plate/ }))
    fireEvent.input(screen.getByLabelText('Eaten at'), { target: { value: '2026-03-10T08:00' } })
    expectMealType('Breakfast')
    pickMealType('Snack')
    fireEvent.input(screen.getByLabelText('Eaten at'), { target: { value: '2026-03-10T18:00' } })
    expectMealType('Snack')
  })

  it('defaults the eaten time on an earlier Day to that Day at the current clock time', async () => {
    const { log, onDone } = await setup({ viewed: day('2026-03-08') })
    fireEvent.click(await screen.findByRole('button', { name: /^(?!Log ).*Schnitzel plate/ }))
    expect(screen.getByLabelText('Eaten at')).toHaveValue('2026-03-08T13:05')
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onDone).toHaveBeenCalled())
    expect(entriesOn(log, day('2026-03-08'))).toHaveLength(1)
  })

  it('asks before Back discards typed input, and keeps it on Keep editing', async () => {
    const { onDone } = await setup({ withRecents: false })
    fillQuick('Apple', { kcal: '95', protein: '', carbs: '', fat: '' })
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    expect(discardDialog()).toBeInTheDocument()
    chooseInDiscardDialog('Keep editing')
    expect(screen.getByLabelText('Name')).toHaveValue('Apple')
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    chooseInDiscardDialog('Discard')
    expect(await screen.findByLabelText('Search foods')).toBeInTheDocument()
    expect(onDone).not.toHaveBeenCalled()
  })

  it('warns on page unload only once something is typed', async () => {
    await setup({ withRecents: false })
    fireEvent.click(screen.getByRole('button', { name: 'Quick entry' }))
    expect(closingTheTabIsWarned()).toBe(false)
    fireEvent.input(screen.getByLabelText('Name'), { target: { value: 'Apple' } })
    await waitFor(() => expect(closingTheTabIsWarned()).toBe(true))
  })

  it('goes back to choosing without logging', async () => {
    const { log, onDone } = await setup()
    fireEvent.click(await screen.findByRole('button', { name: /^(?!Log ).*Toast/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    expect(await screen.findByRole('region', { name: 'Recents' })).toBeInTheDocument()
    expect(onDone).not.toHaveBeenCalled()
    expect(entriesOn(log, TODAY).filter((entry) => entry.eatenAt.getTime() === NOW.getTime())).toEqual([])
  })

  it('blocks saving zero servings with a message', async () => {
    const { onDone } = await setup()
    fireEvent.click(await screen.findByRole('button', { name: /^(?!Log ).*Toast/ }))
    fireEvent.input(screen.getByLabelText('Servings'), { target: { value: '0' } })
    expect(screen.getByText(/Servings must be a positive number/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
    expect(onDone).not.toHaveBeenCalled()
  })

  it('shows a failed save and stays on the confirm step', async () => {
    const { log, onDone } = await setup()
    vi.spyOn(log, 'create').mockRejectedValue(new Error('offline'))
    fireEvent.click(await screen.findByRole('button', { name: /^(?!Log ).*Toast/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('offline')
    expect(onDone).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled()
  })
})

describe('LogScreen adding a drink while logging', () => {
  async function openFood() {
    const view = await setup()
    fireEvent.click(await screen.findByRole('button', { name: /^(?!Log ).*Schnitzel plate/ }))
    return view
  }

  /** The entries this test's save logged: those at `NOW`, apart from the seeded Recents. */
  const loggedNow = (log: LogStore) => entriesOn(log, TODAY).filter((entry) => entry.eatenAt.getTime() === NOW.getTime())

  function typeDrink(name: string, ml: string) {
    fireEvent.click(screen.getByRole('button', { name: 'Add a drink' }))
    fireEvent.input(screen.getByLabelText('Drink name'), { target: { value: name } })
    fireEvent.input(screen.getByLabelText('Drink ml'), { target: { value: ml } })
  }

  async function save(onDone: () => void) {
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onDone).toHaveBeenCalled())
  }

  it('logs a saved Food and a typed drink as two entries sharing day, time and Meal Type', async () => {
    const { log, onDone } = await openFood()
    typeDrink(' Cola ', '330')
    fireEvent.input(screen.getByLabelText('Servings'), { target: { value: '2' } })
    pickMealType('Dinner')
    await save(onDone)

    const entries = loggedNow(log)
    expect(entries).toHaveLength(2)
    expect(entries.find((entry) => entry.name === 'Schnitzel plate')).toMatchObject({ servings: 2, mealType: 'dinner' })
    const drink = entries.find((entry) => entry.name === 'Cola')
    expect(drink).toMatchObject({ source: { kind: 'quick' }, servings: 1, mlPerServing: 330, mealType: 'dinner', nutrition: { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 } })
    expect(drink).not.toHaveProperty('estimated')
  })

  it('asks for the drink’s name and ml, saving nothing until they are given', async () => {
    const { log, onDone } = await openFood()
    typeDrink('', '')
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByText(/drink’s ml/)).toBeInTheDocument()
    expect(loggedNow(log)).toEqual([])
    expect(onDone).not.toHaveBeenCalled()
  })

  it('logs only the Food once the drink is removed', async () => {
    const { log, onDone } = await openFood()
    typeDrink('Cola', '330')
    fireEvent.click(screen.getByRole('button', { name: 'Remove drink' }))
    await save(onDone)

    expect(loggedNow(log).map((entry) => entry.name)).toEqual(['Schnitzel plate'])
  })

  it('lists the saved Foods that are Drinks to pick, and logs the picked one as an entry of that Food', async () => {
    const { log, foods, onDone } = await openFood()
    const colaId = await foods.add({ ...schnitzelFields, name: 'Cola', perServing: { kcal: kcal(139), proteinG: grams(0), carbsG: grams(35), fatG: grams(0) }, mlPerServing: nutrition.milliliters(330), estimated: true })
    fireEvent.click(screen.getByRole('button', { name: 'Add a drink' }))
    const saved = within(await screen.findByRole('list', { name: 'Saved drinks' }))
    expect(saved.queryByText('Schnitzel plate')).not.toBeInTheDocument()

    fireEvent.click(saved.getByText('Cola'))
    expect(screen.queryByLabelText('Drink name')).not.toBeInTheDocument()
    fireEvent.input(screen.getByLabelText('Servings'), { target: { value: '2' } })
    await save(onDone)

    const entries = loggedNow(log)
    expect(entries).toHaveLength(2)
    const drink = entries.find((entry) => entry.name === 'Cola')
    expect(drink).toMatchObject({ source: { kind: 'food', foodId: colaId }, servings: 1, mlPerServing: 330, nutrition: { kcal: 139, carbsG: 35 } })
    expect(drink?.mealType).toBe(entries.find((entry) => entry.name === 'Schnitzel plate')?.mealType)
  })

  it('logs a Quick Entry and a typed drink as two entries sharing day, time and Meal Type', async () => {
    const { log, onDone } = await setup({ withRecents: false })
    fillQuick('Apple', apple)
    typeDrink('Cola', '330')
    pickMealType('Snack')
    await save(onDone)

    const entries = entriesOn(log, TODAY)
    expect(entries.map((entry) => entry.name).sort()).toEqual(['Apple', 'Cola'])
    expect(entries.map((entry) => entry.mealType)).toEqual(['snack', 'snack'])
    expect(entries[0]?.eatenAt).toEqual(entries[1]?.eatenAt)
    expect(entries.find((entry) => entry.name === 'Cola')).toMatchObject({ mlPerServing: 330, servings: 1 })
  })

  it('offers the saved Drinks on the Quick Entry form', async () => {
    const { log, foods, onDone } = await setup({ withRecents: false })
    await foods.add({ ...schnitzelFields, name: 'Cola', mlPerServing: nutrition.milliliters(330) })
    fillQuick('Apple', apple)
    fireEvent.click(screen.getByRole('button', { name: 'Add a drink' }))
    fireEvent.click(within(screen.getByRole('list', { name: 'Saved drinks' })).getByText('Cola'))
    await save(onDone)

    expect(entriesOn(log, TODAY).map((entry) => entry.name).sort()).toEqual(['Apple', 'Cola'])
  })

  it('does not offer a drink when confirming something that is not a saved Food', async () => {
    await setup()
    fireEvent.click(await screen.findByRole('button', { name: /^(?!Log ).*Toast/ }))

    expect(screen.queryByRole('button', { name: 'Add a drink' })).not.toBeInTheDocument()
  })
})

/** Opens the Quick Entry form and fills its name and macros. */
function fillQuick(name: string, macros: { kcal: string; protein: string; carbs: string; fat: string }) {
  fireEvent.click(screen.getByRole('button', { name: 'Quick entry' }))
  fireEvent.input(screen.getByLabelText('Name'), { target: { value: name } })
  fireEvent.input(screen.getByLabelText('Calories (kcal)'), { target: { value: macros.kcal } })
  fireEvent.input(screen.getByLabelText('Protein (g)'), { target: { value: macros.protein } })
  fireEvent.input(screen.getByLabelText('Carbs (g)'), { target: { value: macros.carbs } })
  fireEvent.input(screen.getByLabelText('Fat (g)'), { target: { value: macros.fat } })
}

/** Fills the Quick Entry's ml per Serving; `fillQuick` has opened the form. */
function fillMl(value: string) {
  fireEvent.input(screen.getByLabelText('ml per serving (optional)'), { target: { value } })
}

const apple = { kcal: '95', protein: '0.5', carbs: '25', fat: '0.3' }

describe('LogScreen Quick Entry', () => {
  it('logs a Quick Entry with per-Serving Nutrition × servings and the confirm fields', async () => {
    const { log, onDone } = await setup({ withRecents: false })
    fillQuick('  Apple ', apple)
    fireEvent.input(screen.getByLabelText('Servings'), { target: { value: '2' } })
    expectMealType('Lunch')
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onDone).toHaveBeenCalled())
    expect(entriesOn(log, TODAY)).toEqual([
      expect.objectContaining({
        name: 'Apple',
        source: { kind: 'quick' },
        servings: 2,
        mealType: 'lunch',
        eatenAt: NOW,
        nutrition: { kcal: 190, proteinG: 1, carbsG: 50, fatG: 0.6 },
      }),
    ])
  })

  it('acknowledges a Quick Entry save with the relog snackbar, and Undo takes the entry back', async () => {
    const { log, onDone } = await setup({ withRecents: false })
    fillQuick('  Apple ', apple)
    pickMealType('Dinner')
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onDone).toHaveBeenCalled())
    expect(await screen.findByText('Logged Apple to Dinner')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    await waitFor(() => expect(entriesOn(log, TODAY)).toHaveLength(0))
  })

  it('logs a Quick Entry drink with its ml per Serving, and leaves it off one that is not', async () => {
    const { log, onDone } = await setup({ withRecents: false })
    fillQuick('Juice', apple)
    fillMl('250')
    fireEvent.input(screen.getByLabelText('Servings'), { target: { value: '2' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onDone).toHaveBeenCalled())
    expect(entriesOn(log, TODAY)).toEqual([expect.objectContaining({ name: 'Juice', source: { kind: 'quick' }, servings: 2, mlPerServing: 250 })])
  })

  it('blocks saving an ml per Serving that is not above zero', async () => {
    const { log, onDone } = await setup({ withRecents: false })
    fillQuick('Juice', apple)
    fillMl('0')
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByText('Enter a number above zero, or leave empty.')).toBeInTheDocument()
    expect(onDone).not.toHaveBeenCalled()
    expect(entriesOn(log, TODAY)).toEqual([])
  })

  it('says ml per Serving makes a Quick Entry count toward Hydration', async () => {
    await setup({ withRecents: false })
    fillQuick('Juice', apple)
    expect(screen.getByLabelText('ml per serving (optional)')).toHaveAccessibleDescription('Counts toward Hydration when logged.')
  })

  it('blocks saving ml per Serving text the number input cannot parse', async () => {
    const { log, onDone } = await setup({ withRecents: false })
    fillQuick('Juice', apple)
    const input = screen.getByLabelText('ml per serving (optional)')
    Object.defineProperty(input, 'validity', { value: { badInput: true }, configurable: true })
    fireEvent.input(input, { target: { value: '' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByText('Enter a number above zero, or leave empty.')).toBeInTheDocument()
    expect(onDone).not.toHaveBeenCalled()
    expect(entriesOn(log, TODAY)).toEqual([])
  })

  it('asks before Back discards ml text the number input could not parse, with nothing else typed', async () => {
    await setup({ withRecents: false })
    fireEvent.click(screen.getByRole('button', { name: 'Quick entry' }))
    const input = screen.getByLabelText('ml per serving (optional)')
    Object.defineProperty(input, 'validity', { value: { badInput: true }, configurable: true })
    fireEvent.input(input, { target: { value: '' } })
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    expect(discardDialog()).toBeInTheDocument()
  })

  it('scrolls the first invalid field into view and focuses it when Save fails', async () => {
    const scrolled = vi.fn()
    Element.prototype.scrollIntoView = scrolled
    onTestFinished(() => {
      delete (Element.prototype as Partial<Element>).scrollIntoView
    })
    await setup({ withRecents: false })
    fireEvent.click(screen.getByRole('button', { name: 'Quick entry' }))
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    const name = screen.getByLabelText('Name')
    await waitFor(() => expect(name).toHaveFocus())
    expect(scrolled).toHaveBeenCalledOnce()
    expect(scrolled.mock.contexts[0]).toBe(name)
  })

  it('blocks saving an empty name with a message', async () => {
    const { log, onDone } = await setup({ withRecents: false })
    fillQuick('   ', apple)
    expect(screen.getByText('Enter a name.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled()
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(onDone).not.toHaveBeenCalled()
    expect(entriesOn(log, TODAY)).toEqual([])
  })

  it('blocks saving a negative macro with a message', async () => {
    const { log, onDone } = await setup({ withRecents: false })
    fillQuick('Apple', { ...apple, fat: '-1' })
    expect(screen.getByText('Enter a number, zero or more.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled()
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(onDone).not.toHaveBeenCalled()
    expect(entriesOn(log, TODAY)).toEqual([])
  })

  it.each(['Calories (kcal)', 'Protein (g)', 'Carbs (g)', 'Fat (g)'])('blocks saving %s text the number input cannot parse, with a message', async (label) => {
    const { log, onDone } = await setup({ withRecents: false })
    fillQuick('Apple', apple)
    const input = screen.getByLabelText(label)
    Object.defineProperty(input, 'validity', { value: { badInput: true }, configurable: true })
    fireEvent.input(input, { target: { value: '' } })
    expect(screen.getByText('Enter a number, zero or more.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(onDone).not.toHaveBeenCalled()
    expect(entriesOn(log, TODAY)).toEqual([])
  })

  it('leaves validation to the app, so the browser does not swallow a Save with unparsed text', async () => {
    await setup({ withRecents: false })
    fireEvent.click(screen.getByRole('button', { name: 'Quick entry' }))
    expect(screen.getByLabelText('Name').closest('form')).toHaveAttribute('novalidate')
  })

  it('asks before Back discards macro text the number input could not parse, with nothing else typed', async () => {
    await setup({ withRecents: false })
    fireEvent.click(screen.getByRole('button', { name: 'Quick entry' }))
    const input = screen.getByLabelText('Fat (g)')
    Object.defineProperty(input, 'validity', { value: { badInput: true }, configurable: true })
    fireEvent.input(input, { target: { value: '' } })
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    expect(discardDialog()).toBeInTheDocument()
  })

  it('blocks saving zero servings with a message', async () => {
    const { log, onDone } = await setup({ withRecents: false })
    fillQuick('Apple', apple)
    fireEvent.input(screen.getByLabelText('Servings'), { target: { value: '0' } })
    expect(screen.getByText(/Servings must be a positive number/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled()
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByText(/Servings must be a positive number/)).toBeInTheDocument()
    expect(onDone).not.toHaveBeenCalled()
    expect(entriesOn(log, TODAY)).toEqual([])
  })

  it('blocks saving an invalid eaten time with a message', async () => {
    const { log, onDone } = await setup({ withRecents: false })
    fillQuick('Apple', apple)
    fireEvent.input(screen.getByLabelText('Eaten at'), { target: { value: '' } })
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled()
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByText('Enter the time you ate it.')).toBeInTheDocument()
    expect(onDone).not.toHaveBeenCalled()
    expect(entriesOn(log, TODAY)).toEqual([])
  })

  it('saves blank Protein, Carbs and Fat as 0', async () => {
    const { log, onDone } = await setup({ withRecents: false })
    fillQuick('Apple', { kcal: '100', protein: '', carbs: '', fat: '' })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onDone).toHaveBeenCalled())
    expect(screen.queryByText('Enter a number, zero or more.')).toBeNull()
    expect(entriesOn(log, TODAY)).toEqual([expect.objectContaining({ name: 'Apple', nutrition: expect.objectContaining({ kcal: 100, proteinG: 0, carbsG: 0, fatG: 0 }) })])
  })

  it('lays Protein, Carbs and Fat out in one row, apart from Calories', async () => {
    await setup({ withRecents: false })
    fireEvent.click(screen.getByRole('button', { name: 'Quick entry' }))
    const row = screen.getByLabelText('Protein (g)').closest('.macro-row')
    expect(row).not.toBeNull()
    expect(row).toContainElement(screen.getByLabelText('Carbs (g)'))
    expect(row).toContainElement(screen.getByLabelText('Fat (g)'))
    expect(row).not.toContainElement(screen.getByLabelText('Calories (kcal)'))
  })

  it('insets the fields in the macro row less, so their labels fit at 360px', () => {
    expect(cssRule('.macro-row .ui-field__control')).toContain('padding-inline: var(--md-sys-spacing-2)')
    expect(cssRule('.macro-row .ui-field__label')).toContain('inset-inline-start: var(--md-sys-spacing-2)')
    expect(cssRule('.macro-row .ui-field__label')).toContain('max-width: calc(100% - 2 * var(--md-sys-spacing-2))')
    expect(cssRule('.macro-row .ui-field__outline')).toContain('padding-inline: var(--md-sys-spacing-1)')
  })

  it('still requires Calories', async () => {
    const { log, onDone } = await setup({ withRecents: false })
    fillQuick('Apple', { kcal: '', protein: '', carbs: '', fat: '' })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getAllByText('Enter a number, zero or more.')).toHaveLength(1)
    expect(onDone).not.toHaveBeenCalled()
    expect(entriesOn(log, TODAY)).toEqual([])
  })

  it('shows every message when Save is tapped on an untouched form', async () => {
    const { onDone } = await setup({ withRecents: false })
    fireEvent.click(screen.getByRole('button', { name: 'Quick entry' }))
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled()
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByText('Enter a name.')).toBeInTheDocument()
    expect(screen.getAllByText('Enter a number, zero or more.')).toHaveLength(1)
    expect(onDone).not.toHaveBeenCalled()
  })

  it('goes back to choosing without logging', async () => {
    const { onDone } = await setup({ withRecents: false })
    fireEvent.click(screen.getByRole('button', { name: 'Quick entry' }))
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    expect(await screen.findByLabelText('Search foods')).toBeInTheDocument()
    expect(onDone).not.toHaveBeenCalled()
  })
})

/** The live Foods, read once. */
function foodsIn(foods: Foods) {
  let latest: readonly SavedFood[] = []
  foods.watch((list) => (latest = list))()
  return latest
}

describe('LogScreen Quick Entry checkboxes', () => {
  it('are the kit Checkbox', async () => {
    await setup({ withRecents: false })
    fireEvent.click(screen.getByRole('button', { name: 'Quick entry' }))
    for (const label of ['Save as food', 'Estimated']) {
      expectKitCheckbox(screen.getByLabelText(label))
    }
  })
})

describe('LogScreen Quick Entry saved as a Food', () => {
  it('creates the Food first and logs a Food entry instead of a Quick Entry', async () => {
    const { foods, log, onDone } = await setup({ withRecents: false })
    fillQuick('Apple', apple)
    fireEvent.click(screen.getByLabelText('Save as food'))
    fireEvent.input(screen.getByLabelText('Place (optional)'), { target: { value: ' Home ' } })
    fireEvent.input(screen.getByLabelText('Serving label (optional)'), { target: { value: '1 apple' } })
    fireEvent.click(screen.getByLabelText('Estimated'))
    fireEvent.input(screen.getByLabelText('Servings'), { target: { value: '2' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onDone).toHaveBeenCalled())

    const saved = foodsIn(foods).find((food) => food.name === 'Apple')
    expect(saved).toMatchObject({
      place: 'Home',
      servingLabel: '1 apple',
      estimated: true,
      perServing: { kcal: 95, proteinG: 0.5, carbsG: 25, fatG: 0.3 },
    })
    expect(entriesOn(log, TODAY)).toEqual([
      expect.objectContaining({ name: 'Apple', source: { kind: 'food', foodId: saved?.id }, servings: 2, estimated: true }),
    ])
  })

  it('saves a drink as a Food with its ml per Serving, and logs it as a Drink', async () => {
    const { foods, log, onDone } = await setup({ withRecents: false })
    fillQuick('Juice', apple)
    fillMl('250')
    fireEvent.click(screen.getByLabelText('Save as food'))
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onDone).toHaveBeenCalled())
    expect(foodsIn(foods).find((food) => food.name === 'Juice')).toMatchObject({ mlPerServing: 250 })
    expect(entriesOn(log, TODAY)).toEqual([expect.objectContaining({ name: 'Juice', source: expect.objectContaining({ kind: 'food' }), mlPerServing: 250 })])
  })

  it('leaves out an empty place and serving label, and is not Estimated by default', async () => {
    const { foods, onDone } = await setup({ withRecents: false })
    fillQuick('Apple', apple)
    fireEvent.click(screen.getByLabelText('Save as food'))
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onDone).toHaveBeenCalled())
    const saved = foodsIn(foods).find((food) => food.name === 'Apple')
    expect(saved?.estimated).toBe(false)
    expect(saved?.place).toBeUndefined()
    expect(saved?.servingLabel).toBeUndefined()
  })

  it('does not save a Food when the box is unticked', async () => {
    const { foods, onDone } = await setup({ withRecents: false })
    fillQuick('Apple', apple)
    expect(screen.queryByLabelText('Place (optional)')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onDone).toHaveBeenCalled())
    expect(foodsIn(foods).map((food) => food.name)).toEqual(['Schnitzel plate'])
  })

  it('on a failed log, keeps the form and a retry reuses the Food it already saved', async () => {
    const { foods, log, onDone } = await setup({ withRecents: false })
    const create = vi.spyOn(log, 'create').mockRejectedValueOnce(new Error('offline'))
    fillQuick('Apple', apple)
    fireEvent.click(screen.getByLabelText('Save as food'))
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('offline')
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onDone).toHaveBeenCalled())
    expect(create).toHaveBeenCalledTimes(2)
    expect(foodsIn(foods).filter((food) => food.name === 'Apple')).toHaveLength(1)
  })

  it('on a retry after editing the fields, brings the Food it saved up to date and logs against it', async () => {
    const { foods, log, onDone } = await setup({ withRecents: false })
    vi.spyOn(log, 'create').mockRejectedValueOnce(new Error('offline'))
    fillQuick('Apple', apple)
    fireEvent.click(screen.getByLabelText('Save as food'))
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await screen.findByRole('alert')
    fireEvent.input(screen.getByLabelText('Name'), { target: { value: 'Green apple' } })
    fireEvent.input(screen.getByLabelText('Calories (kcal)'), { target: { value: '80' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onDone).toHaveBeenCalled())
    const apples = foodsIn(foods).filter((food) => food.name.includes('apple') || food.name.includes('Apple'))
    expect(apples).toHaveLength(1)
    expect(apples[0]).toMatchObject({ name: 'Green apple', perServing: { kcal: 80 } })
    expect(entriesOn(log, TODAY)).toEqual([
      expect.objectContaining({ name: 'Green apple', source: { kind: 'food', foodId: apples[0]?.id } }),
    ])
  })

  it('on a retry with Save as food unticked, removes the Food the first attempt saved and logs a Quick Entry', async () => {
    const { foods, log, onDone } = await setup({ withRecents: false })
    vi.spyOn(log, 'create').mockRejectedValueOnce(new Error('offline'))
    fillQuick('Apple', apple)
    fireEvent.click(screen.getByLabelText('Save as food'))
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await screen.findByRole('alert')
    fireEvent.click(screen.getByLabelText('Save as food'))
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onDone).toHaveBeenCalled())
    expect(foodsIn(foods).map((food) => food.name)).toEqual(['Schnitzel plate'])
    expect(entriesOn(log, TODAY)).toEqual([expect.objectContaining({ name: 'Apple', source: { kind: 'quick' } })])
  })

  it('logs once when Save is submitted twice at once', async () => {
    const { foods, log, onDone } = await setup({ withRecents: false })
    fillQuick('Apple', apple)
    fireEvent.click(screen.getByLabelText('Save as food'))
    const form = screen.getByRole('button', { name: 'Save' }).closest('form') as HTMLFormElement
    fireEvent.submit(form)
    fireEvent.submit(form)
    await waitFor(() => expect(onDone).toHaveBeenCalled())
    expect(entriesOn(log, TODAY)).toHaveLength(1)
    expect(foodsIn(foods).filter((food) => food.name === 'Apple')).toHaveLength(1)
  })

  it('shows no validation message until a field has been typed in', async () => {
    await setup({ withRecents: false })
    fireEvent.click(screen.getByRole('button', { name: 'Quick entry' }))
    expect(screen.queryByText('Enter a name.')).toBeNull()
    expect(screen.queryByText('Enter a number, zero or more.')).toBeNull()
    fireEvent.input(screen.getByLabelText('Name'), { target: { value: ' ' } })
    expect(screen.getByText('Enter a name.')).toBeInTheDocument()
    expect(screen.queryByText('Enter a number, zero or more.')).toBeNull()
  })
})

describe('LogScreen Quick Entry that is Estimated but not saved as a Food', () => {
  it('stores the Log Entry as estimated, with no Food created', async () => {
    const { foods, log, onDone } = await setup({ withRecents: false })
    fillQuick('Apple', apple)
    fireEvent.click(screen.getByLabelText('Estimated'))
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onDone).toHaveBeenCalled())
    expect(entriesOn(log, TODAY)).toEqual([
      expect.objectContaining({ name: 'Apple', source: { kind: 'quick' }, estimated: true }),
    ])
    expect(foodsIn(foods).map((food) => food.name)).toEqual(['Schnitzel plate'])
  })

  it('leaves the entry unflagged when not Estimated', async () => {
    const { log, onDone } = await setup({ withRecents: false })
    fillQuick('Apple', apple)
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onDone).toHaveBeenCalled())
    expect(entriesOn(log, TODAY)[0]?.estimated).toBeUndefined()
  })
})

describe('LogScreen opened from an estimate link', () => {
  const full: EstimateLink = {
    name: 'Shawarma plate',
    place: 'Hummus Bar',
    kcal: '820',
    proteinG: '41',
    carbsG: '70',
    fatG: '38',
    servings: '1.5',
    estimated: true,
  }

  async function setupLink(estimate: EstimateLink) {
    const foods: Foods = fakeFoods()
    const log: LogStore = fakeLogStore()
    const onDone = vi.fn()
    renderInAppBar(<LogScreen recipes={fakeRecipes()} log={log} foods={foods} items={fakeItems()} day={TODAY} now={NOW} onDone={onDone} estimate={estimate} />)
    return { foods, log, onDone }
  }

  it('opens a Quick Entry filled from a full link, with Save as food ticked and Estimated set', async () => {
    await setupLink(full)
    expect(screen.getByLabelText('Name')).toHaveValue('Shawarma plate')
    expect(screen.getByLabelText('Place (optional)')).toHaveValue('Hummus Bar')
    expect(screen.getByLabelText('Calories (kcal)')).toHaveValue(820)
    expect(screen.getByLabelText('Protein (g)')).toHaveValue(41)
    expect(screen.getByLabelText('Carbs (g)')).toHaveValue(70)
    expect(screen.getByLabelText('Fat (g)')).toHaveValue(38)
    expect(screen.getByLabelText('Servings')).toHaveValue(1.5)
    expect(screen.getByLabelText('Save as food')).toBeChecked()
    expect(screen.getByLabelText('Estimated')).toBeChecked()
    expectMealType('Lunch')
    expect(screen.getByLabelText('Eaten at')).toHaveValue('2026-03-10T13:05')
  })

  it('blocks saving a macro the estimate link gave unreadably, until it is typed', async () => {
    const { log, onDone } = await setupLink(parseEstimateLink('name=Soup&kcal=200&protein=abc&fat=-3')!)
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getAllByText('Enter a number, zero or more.')).toHaveLength(2)
    expect(onDone).not.toHaveBeenCalled()
    expect(entriesOn(log, TODAY)).toEqual([])
    fireEvent.input(screen.getByLabelText('Protein (g)'), { target: { value: '4' } })
    fireEvent.input(screen.getByLabelText('Fat (g)'), { target: { value: '2' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onDone).toHaveBeenCalled())
    expect(entriesOn(log, TODAY)).toEqual([expect.objectContaining({ nutrition: { kcal: 200, proteinG: 4, carbsG: 0, fatG: 2 } })])
  })

  it('saves nothing until Save, then saves the Food and logs it with the servings', async () => {
    const { foods, log, onDone } = await setupLink(full)
    expect(foodsIn(foods)).toEqual([])
    expect(entriesOn(log, TODAY)).toEqual([])
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onDone).toHaveBeenCalled())
    expect(foodsIn(foods)).toEqual([
      expect.objectContaining({ name: 'Shawarma plate', place: 'Hummus Bar', estimated: true }),
    ])
    expect(entriesOn(log, TODAY)).toEqual([expect.objectContaining({ name: 'Shawarma plate', servings: 1.5 })])
  })

  describe('carrying a drink', () => {
    const withDrink: EstimateLink = { ...full, servings: '1', drink: { name: 'Coke', ml: '330', kcal: '139', proteinG: '0', carbsG: '35', fatG: '0' } }

    it('shows the drink on the form beside the food', async () => {
      await setupLink(withDrink)
      expect(screen.getByLabelText('Name')).toHaveValue('Shawarma plate')
      expect(screen.getByLabelText('Drink name')).toHaveValue('Coke')
      expect(screen.getByLabelText('Drink ml')).toHaveValue(330)
      expect(screen.getByLabelText('Drink calories (kcal)')).toHaveValue(139)
      expect(screen.getByLabelText('Drink carbs (g)')).toHaveValue(35)
    })

    it('logs the food and the drink as two entries sharing day, time and Meal Type, the drink counting its ml', async () => {
      const { log, onDone } = await setupLink(withDrink)
      fireEvent.click(screen.getByRole('button', { name: 'Save' }))
      await waitFor(() => expect(onDone).toHaveBeenCalled())
      const entries = entriesOn(log, TODAY)
      expect(entries).toHaveLength(2)
      const food = entries.find((entry) => entry.name === 'Shawarma plate')
      const drink = entries.find((entry) => entry.name === 'Coke')
      expect(food?.mlPerServing).toBeUndefined()
      expect(drink).toMatchObject({ source: { kind: 'quick' }, servings: 1, mlPerServing: 330, estimated: true, nutrition: { kcal: 139, carbsG: 35 } })
      expect(drink?.mealType).toBe(food?.mealType)
      expect(drink?.eatenAt).toEqual(food?.eatenAt)
    })

    it('keeps the drink on the link’s Estimated flag when the food’s is unticked', async () => {
      const { log, onDone } = await setupLink(withDrink)
      fireEvent.click(screen.getByLabelText('Estimated'))
      fireEvent.click(screen.getByRole('button', { name: 'Save' }))
      await waitFor(() => expect(onDone).toHaveBeenCalled())
      const entries = entriesOn(log, TODAY)
      expect(entries.find((entry) => entry.name === 'Coke')).toMatchObject({ estimated: true })
      expect(entries.find((entry) => entry.name === 'Shawarma plate')).not.toHaveProperty('estimated')
    })

    it('leaves neither logged when the drink fails to save, so a retry logs both as the form then is', async () => {
      const { log, onDone } = await setupLink(withDrink)
      const create = log.create.bind(log)
      const spy = vi.spyOn(log, 'create').mockImplementationOnce(create).mockRejectedValueOnce(new Error('offline'))
      fireEvent.click(screen.getByRole('button', { name: 'Save' }))
      await screen.findByRole('alert')
      expect(entriesOn(log, TODAY)).toEqual([])
      fireEvent.input(screen.getByLabelText('Eaten at'), { target: { value: '2026-03-10T09:00' } })
      fireEvent.click(screen.getByRole('button', { name: 'Save' }))
      await waitFor(() => expect(onDone).toHaveBeenCalled())
      expect(spy).toHaveBeenCalledTimes(4)
      const entries = entriesOn(log, TODAY)
      expect(entries).toHaveLength(2)
      for (const entry of entries) expect(entry.eatenAt).toEqual(new Date('2026-03-10T09:00'))
    })

    it('logs only the food once the drink is removed', async () => {
      const { log, onDone } = await setupLink(withDrink)
      fireEvent.click(screen.getByRole('button', { name: 'Remove drink' }))
      expect(screen.queryByLabelText('Drink name')).not.toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: 'Save' }))
      await waitFor(() => expect(onDone).toHaveBeenCalled())
      expect(entriesOn(log, TODAY)).toEqual([expect.objectContaining({ name: 'Shawarma plate' })])
    })

    it('logs the drink as edited', async () => {
      const { log, onDone } = await setupLink(withDrink)
      fireEvent.input(screen.getByLabelText('Drink ml'), { target: { value: '500' } })
      fireEvent.click(screen.getByRole('button', { name: 'Save' }))
      await waitFor(() => expect(onDone).toHaveBeenCalled())
      expect(entriesOn(log, TODAY)).toContainEqual(expect.objectContaining({ name: 'Coke', mlPerServing: 500 }))
    })

    it('keeps the food’s fields and asks for a missing drink ml, saving nothing until it is given', async () => {
      const { log, onDone } = await setupLink({ ...withDrink, drink: { ...withDrink.drink!, ml: '' } })
      expect(screen.getByLabelText('Name')).toHaveValue('Shawarma plate')
      expect(screen.getByLabelText('Calories (kcal)')).toHaveValue(820)
      fireEvent.click(screen.getByRole('button', { name: 'Save' }))
      expect(await screen.findByText(/drink’s ml/)).toBeInTheDocument()
      expect(entriesOn(log, TODAY)).toEqual([])
      fireEvent.input(screen.getByLabelText('Drink ml'), { target: { value: '250' } })
      fireEvent.click(screen.getByRole('button', { name: 'Save' }))
      await waitFor(() => expect(onDone).toHaveBeenCalled())
      expect(entriesOn(log, TODAY)).toHaveLength(2)
    })

    it('blocks saving a drink macro the estimate link gave unreadably, until it is typed', async () => {
      const { log, onDone } = await setupLink(parseEstimateLink('name=Fries&kcal=300&drink=Coke&drinkMl=330&drinkKcal=140kcal')!)
      fireEvent.click(screen.getByRole('button', { name: 'Save' }))
      expect(screen.getAllByText('Enter a number, zero or more.')).toHaveLength(1)
      expect(onDone).not.toHaveBeenCalled()
      expect(entriesOn(log, TODAY)).toEqual([])
      fireEvent.input(screen.getByLabelText('Drink calories (kcal)'), { target: { value: '140' } })
      fireEvent.click(screen.getByRole('button', { name: 'Save' }))
      await waitFor(() => expect(onDone).toHaveBeenCalled())
      expect(entriesOn(log, TODAY).find((entry) => entry.name === 'Coke')).toMatchObject({ nutrition: { kcal: 140 } })
    })

    it('saves a drink’s blank Protein, Carbs and Fat as 0', async () => {
      const { log, onDone } = await setupLink(withDrink)
      for (const label of ['Drink protein (g)', 'Drink carbs (g)', 'Drink fat (g)']) {
        fireEvent.input(screen.getByLabelText(label), { target: { value: '' } })
      }
      fireEvent.click(screen.getByRole('button', { name: 'Save' }))
      await waitFor(() => expect(onDone).toHaveBeenCalled())
      expect(entriesOn(log, TODAY).find((entry) => entry.name === 'Coke')).toMatchObject({ nutrition: { kcal: 139, proteinG: 0, carbsG: 0, fatG: 0 } })
    })

    it('blocks saving a drink with blank Calories, with a message', async () => {
      const { log, onDone } = await setupLink(withDrink)
      fireEvent.input(screen.getByLabelText('Drink calories (kcal)'), { target: { value: '' } })
      fireEvent.click(screen.getByRole('button', { name: 'Save' }))
      expect(screen.getByText('Enter a number, zero or more.')).toBeInTheDocument()
      expect(onDone).not.toHaveBeenCalled()
      expect(entriesOn(log, TODAY)).toEqual([])
    })

    it.each(['Drink calories (kcal)', 'Drink protein (g)', 'Drink carbs (g)', 'Drink fat (g)'])('blocks saving %s text the number input cannot parse, with a message', async (label) => {
      const { log, onDone } = await setupLink(withDrink)
      const input = screen.getByLabelText(label)
      Object.defineProperty(input, 'validity', { value: { badInput: true }, configurable: true })
      fireEvent.input(input, { target: { value: '' } })
      fireEvent.click(screen.getByRole('button', { name: 'Save' }))
      expect(screen.getByText('Enter a number, zero or more.')).toBeInTheDocument()
      expect(onDone).not.toHaveBeenCalled()
      expect(entriesOn(log, TODAY)).toEqual([])
    })

    it('shows no drink fields for a link without one', async () => {
      await setupLink(full)
      expect(screen.queryByLabelText('Drink name')).not.toBeInTheDocument()
    })
  })

  it('logs against an existing Food with the same name and place, with that Food\'s own values', async () => {
    const { foods, log, onDone } = await setupLink(full)
    const existingId = await foods.add({ ...schnitzelFields, name: 'Shawarma plate', place: 'Hummus Bar' })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onDone).toHaveBeenCalled())
    expect(foodsIn(foods)).toEqual([expect.objectContaining({ id: existingId, perServing: schnitzelFields.perServing, estimated: false })])
    const [entry] = entriesOn(log, TODAY)
    expect(entry).toEqual(expect.objectContaining({ name: 'Shawarma plate', source: { kind: 'food', foodId: existingId }, servings: 1.5 }))
    expect(entry?.nutrition.kcal).toBe(750)
    expect(entry?.estimated).toBeUndefined()
  })

  it('logs a typed ml per Serving against an existing Food that has none, and keeps the Food\'s own when it has one', async () => {
    const { foods, log, onDone } = await setupLink(full)
    await foods.add({ ...schnitzelFields, name: 'Shawarma plate', place: 'Hummus Bar' })
    fillMl('300')
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onDone).toHaveBeenCalled())
    expect(entriesOn(log, TODAY)).toEqual([expect.objectContaining({ name: 'Shawarma plate', mlPerServing: 300 })])
  })

  it('logs an existing Food\'s own ml per Serving over the one typed', async () => {
    const { foods, log, onDone } = await setupLink(full)
    await foods.add({ ...schnitzelFields, name: 'Shawarma plate', place: 'Hummus Bar', mlPerServing: nutrition.milliliters(200) })
    fillMl('300')
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onDone).toHaveBeenCalled())
    expect(entriesOn(log, TODAY)).toEqual([expect.objectContaining({ name: 'Shawarma plate', mlPerServing: 200 })])
  })

  it('logs an Estimated existing Food Estimated, whatever the link says', async () => {
    const { foods, log, onDone } = await setupLink({ ...full, estimated: false })
    const existingId = await foods.add({ ...schnitzelFields, name: 'Shawarma plate', place: 'Hummus Bar', estimated: true })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onDone).toHaveBeenCalled())
    expect(entriesOn(log, TODAY)).toEqual([expect.objectContaining({ source: { kind: 'food', foodId: existingId }, estimated: true })])
  })

  it('matches the existing Food ignoring case and surrounding space', async () => {
    const { foods, log, onDone } = await setupLink(full)
    const existingId = await foods.add({ ...schnitzelFields, name: ' shawarma PLATE ', place: 'hummus bar' })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onDone).toHaveBeenCalled())
    expect(foodsIn(foods)).toHaveLength(1)
    expect(entriesOn(log, TODAY)).toEqual([expect.objectContaining({ source: { kind: 'food', foodId: existingId } })])
  })

  it('still creates a Food when only the name matches an existing Food', async () => {
    const { foods, log, onDone } = await setupLink(full)
    const otherId = await foods.add({ ...schnitzelFields, name: 'Shawarma plate', place: 'Other Place' })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onDone).toHaveBeenCalled())
    expect(foodsIn(foods)).toHaveLength(2)
    const created = foodsIn(foods).find((food) => food.id !== otherId)
    expect(entriesOn(log, TODAY)).toEqual([expect.objectContaining({ source: { kind: 'food', foodId: created?.id } })])
  })

  it('with Save as food unticked, logs a Quick Entry and leaves the Foods alone even when a Food matches', async () => {
    const { foods, log, onDone } = await setupLink(full)
    await foods.add({ ...schnitzelFields, name: 'Shawarma plate', place: 'Hummus Bar' })
    fireEvent.click(screen.getByLabelText('Save as food'))
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onDone).toHaveBeenCalled())
    expect(foodsIn(foods)).toHaveLength(1)
    expect(entriesOn(log, TODAY)).toEqual([expect.objectContaining({ name: 'Shawarma plate', source: { kind: 'quick' }, estimated: true })])
  })

  it('drops the Food a failed first save created when a retry edits the form into a match for another Food', async () => {
    const { foods, log, onDone } = await setupLink(full)
    const existingId = await foods.add({ ...schnitzelFields, name: 'Shawarma plate', place: 'Other Place' })
    const create = vi.spyOn(log, 'create').mockRejectedValueOnce(new Error('offline'))
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await screen.findByRole('alert')
    expect(foodsIn(foods)).toHaveLength(2)
    fireEvent.input(screen.getByLabelText('Place (optional)'), { target: { value: 'Other Place' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onDone).toHaveBeenCalled())
    expect(create).toHaveBeenCalledTimes(2)
    expect(foodsIn(foods)).toEqual([expect.objectContaining({ id: existingId })])
    expect(entriesOn(log, TODAY)).toEqual([expect.objectContaining({ source: { kind: 'food', foodId: existingId } })])
  })

  it('leaves what a partial link omits empty, shows its messages on Save, and stays editable', async () => {
    const { log, onDone } = await setupLink({ ...full, place: '', kcal: '', proteinG: '', carbsG: '', fatG: '', servings: '1', estimated: false })
    expect(screen.getByLabelText('Name')).toHaveValue('Shawarma plate')
    expect(screen.getByLabelText('Calories (kcal)')).toHaveValue(null)
    expect(screen.getByLabelText('Servings')).toHaveValue(1)
    expect(screen.getByLabelText('Estimated')).not.toBeChecked()
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled()
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getAllByText('Enter a number, zero or more.')).toHaveLength(1)
    expect(onDone).not.toHaveBeenCalled()
    expect(entriesOn(log, TODAY)).toEqual([])
    fireEvent.input(screen.getByLabelText('Calories (kcal)'), { target: { value: '500' } })
    fireEvent.input(screen.getByLabelText('Protein (g)'), { target: { value: '20' } })
    fireEvent.input(screen.getByLabelText('Carbs (g)'), { target: { value: '50' } })
    fireEvent.input(screen.getByLabelText('Fat (g)'), { target: { value: '10' } })
    expect(screen.queryByText('Enter a number, zero or more.')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onDone).toHaveBeenCalled())
    expect(entriesOn(log, TODAY)).toEqual([expect.objectContaining({ name: 'Shawarma plate' })])
  })

  it('shows messages on Save for an invalid link, with no name and no Nutrition', async () => {
    const { log, onDone } = await setupLink({ ...full, name: '', place: '', kcal: '', proteinG: '', carbsG: '', fatG: '', servings: '1', estimated: false })
    expect(screen.getByLabelText('Name')).toHaveValue('')
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled()
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByText('Enter a name.')).toBeInTheDocument()
    expect(onDone).not.toHaveBeenCalled()
    expect(entriesOn(log, TODAY)).toEqual([])
  })
})

describe('LogScreen back arrow', () => {
  it('has one Back on each step', async () => {
    renderInAppBar(<LogScreen recipes={fakeRecipes()} log={fakeLogStore()} foods={fakeFoods()} items={fakeItems()} day={TODAY} now={NOW} onDone={vi.fn()} />)
    expectOneBackInAppBar()
    fireEvent.click(screen.getByRole('button', { name: 'Quick entry' }))
    expectOneBackInAppBar()
  })

  it('has one Back on the Confirm step', async () => {
    await setup()
    fireEvent.click(await screen.findByRole('button', { name: /^(?!Log ).*Schnitzel plate/ }))
    await screen.findByLabelText('Servings')
    expectOneBackInAppBar()
  })
})

describe('LogScreen system back', () => {
  it('returns from the confirm step to the Log list', async () => {
    const { onDone } = await setup()
    const depth = history.length
    fireEvent.click(await screen.findByRole('button', { name: /^(?!Log ).*Toast/ }))
    expect(history.length).toBe(depth + 1)
    history.back()
    expect(await screen.findByLabelText('Search foods')).toBeInTheDocument()
    expect(onDone).not.toHaveBeenCalled()
  })

  it('returns from the Quick Entry step to the Log list', async () => {
    const { onDone } = await setup({ withRecents: false })
    fireEvent.click(screen.getByRole('button', { name: 'Quick entry' }))
    history.back()
    expect(await screen.findByLabelText('Search foods')).toBeInTheDocument()
    expect(onDone).not.toHaveBeenCalled()
  })

  it('leaves the history where it started once a step is saved', async () => {
    const { onDone } = await setup()
    fireEvent.click(await screen.findByRole('button', { name: /^(?!Log ).*Toast/ }))
    const depth = history.length
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onDone).toHaveBeenCalled())
    expect(history.length).toBe(depth)
    expect(location.hash).toBe('')
  })
})

describe('LogScreen system back, beyond one visit', () => {
  it('drops a step entry it remounts onto, so the list needs one Back, not two', async () => {
    const { onDone, unmount } = await setup()
    fireEvent.click(await screen.findByRole('button', { name: /^(?!Log ).*Toast/ }))
    expect(history.state).toMatchObject({ logStep: true })
    unmount()
    const remounted = renderInAppBar(<LogScreen recipes={fakeRecipes()} log={fakeLogStore()} foods={fakeFoods()} items={fakeItems()} day={TODAY} now={NOW} onDone={onDone} />)
    expect(await screen.findByLabelText('Search foods')).toBeInTheDocument()
    await waitFor(() => expect(history.state).not.toMatchObject({ logStep: true }))
    remounted.unmount()
  })

  it('gives an estimate link’s Quick Entry its own entry, so system back and Back both return to the list', async () => {
    const onDone = vi.fn()
    renderInAppBar(
      <LogScreen recipes={fakeRecipes()} log={fakeLogStore()} foods={fakeFoods()} items={fakeItems()} day={TODAY} now={NOW} onDone={onDone} estimate={{ name: 'Shawarma plate', place: '', kcal: '', proteinG: '', carbsG: '', fatG: '', servings: '1', estimated: false }} />,
    )
    await waitFor(() => expect(history.state).toMatchObject({ logStep: true }))
    history.back()
    expect(await screen.findByLabelText('Search foods')).toBeInTheDocument()
    expect(onDone).not.toHaveBeenCalled()
  })
})

describe('LogScreen Recents, relog', () => {
  const relogOf = async (name: string) => within((await screen.findByText(name)).closest('li')!).getByRole('button', { name: /^Log .* now$/ })
  const addedAtNow = async (log: LogStore) => (await log.recent(10)).filter((entry) => entry.eatenAt.getTime() === NOW.getTime())

  it('logs 1 serving at the default eaten time with the guessed Meal Type, stays on the screen, and Undo soft-deletes it', async () => {
    const { log } = await setup()
    fireEvent.click(await relogOf('Schnitzel plate'))
    expect(await screen.findByText('Logged Schnitzel plate to Lunch')).toBeInTheDocument()
    const added = await addedAtNow(log)
    expect(added).toHaveLength(1)
    expect(added[0]).toMatchObject({ name: 'Schnitzel plate', servings: 1, mealType: 'lunch', nutrition: schnitzelFields.perServing })
    expect(screen.getByRole('region', { name: 'Recents' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    await waitFor(async () => expect(await addedAtNow(log)).toHaveLength(0))
  })

  it('names the Meal Type the entry was saved under, not a fixed one, at a non-lunch time', async () => {
    const earlyNow = new Date(2026, 2, 10, 10, 56)
    const { log } = await setup({ now: earlyNow })
    fireEvent.click(await relogOf('Schnitzel plate'))
    expect(await screen.findByText('Logged Schnitzel plate to Breakfast')).toBeInTheDocument()
    const added = (await log.recent(10)).filter((entry) => entry.eatenAt.getTime() === earlyNow.getTime())
    expect(added).toHaveLength(1)
    expect(added[0]).toMatchObject({ mealType: 'breakfast' })
  })

  it('carries the Estimated flag of a Quick Entry Recent', async () => {
    const { log } = await setup({ extraEntries: [{ ...quickToast, name: 'Guess', estimated: true, eatenAt: new Date(2026, 2, 9, 8) }] })
    fireEvent.click(await relogOf('Guess'))
    await waitFor(async () => expect((await addedAtNow(log))[0]?.estimated).toBe(true))
  })

  it('carries the Estimated flag of a saved Food Recent', async () => {
    const { log } = await setup({ foodEstimated: true })
    fireEvent.click(await relogOf('Schnitzel plate'))
    await waitFor(async () => expect((await addedAtNow(log))[0]?.estimated).toBe(true))
  })

  it('logs on an earlier Day at that Day at the current clock time', async () => {
    const { log } = await setup({ viewed: day('2026-03-08') })
    fireEvent.click(await relogOf('Schnitzel plate'))
    const eatenAt = new Date(2026, 2, 8, 13, 5)
    await waitFor(async () => expect((await log.recent(10)).filter((entry) => entry.eatenAt.getTime() === eatenAt.getTime())).toHaveLength(1))
  })

  it('logs once on a double tap', async () => {
    const { log } = await setup()
    const button = await relogOf('Schnitzel plate')
    fireEvent.click(button)
    fireEvent.click(button)
    await screen.findByText('Logged Schnitzel plate to Lunch')
    expect(await addedAtNow(log)).toHaveLength(1)
  })

  it('disables the relog button while a relog is in flight', async () => {
    await setup()
    const button = await relogOf('Schnitzel plate')
    expect(button).toBeEnabled()
    fireEvent.click(button)
    expect(button).toBeDisabled()
    await screen.findByText('Logged Schnitzel plate to Lunch')
  })

  it('offers relog as an icon button, not a labelled tonal button', async () => {
    await setup()
    const button = await relogOf('Schnitzel plate')
    expect(button).toHaveClass('ui-icon-button')
    expect(button).toHaveTextContent('')
  })

  it('names each relog button after its row', async () => {
    await setup()
    const section = await screen.findByRole('region', { name: 'Recents' })
    expect(within(section).getByRole('button', { name: 'Log Schnitzel plate now' })).toBeInTheDocument()
    expect(within(section).getByRole('button', { name: 'Log Toast now' })).toBeInTheDocument()
  })

  it('reports a failed Undo on the snackbar', async () => {
    const { log } = await setup()
    vi.spyOn(log, 'softDelete').mockRejectedValue(new Error('offline'))
    fireEvent.click(await relogOf('Schnitzel plate'))
    fireEvent.click(await screen.findByRole('button', { name: 'Undo' }))
    expect(await screen.findByText('offline')).toBeInTheDocument()
  })

  it('still opens the confirm form on a row tap', async () => {
    await setup()
    const recentsSection = await screen.findByRole('region', { name: 'Recents' })
    fireEvent.click(await within(recentsSection).findByRole('button', { name: /^(?!Log ).*Schnitzel plate/ }))
    expect(await screen.findByRole('button', { name: 'Save' })).toBeInTheDocument()
  })
})

describe('LogScreen Catalogue Items', () => {
  const search = (text: string) => fireEvent.input(screen.getByLabelText('Search foods'), { target: { value: text } })

  it('offers a live Item with no Food that matches the typed text, in its own group after Foods', async () => {
    const { items } = await setup()
    items.seed('Protein drink')
    items.seed('Toilet paper')
    search('protein')
    const group = await screen.findByRole('region', { name: 'Catalogue items' })
    expect(within(group).getByText('Protein drink')).toBeInTheDocument()
    expect(within(group).queryByText('Toilet paper')).toBeNull()
    const foodsGroup = screen.getByRole('region', { name: 'Foods' })
    expect(foodsGroup.compareDocumentPosition(group) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('offers no Items while nothing is typed', async () => {
    const { items } = await setup()
    items.seed('Protein drink')
    await screen.findByRole('region', { name: 'Recents' })
    expect(screen.queryByRole('region', { name: 'Catalogue items' })).toBeNull()
  })

  it('opens the Food form with the Item\'s name when picked, and saving creates a Food linked to the Item and logs it', async () => {
    const { items, foods, log, onDone } = await setup({ withRecents: false })
    const item = items.seed('Protein drink')
    search('protein')
    fireEvent.click(await within(await screen.findByRole('region', { name: 'Catalogue items' })).findByText('Protein drink'))
    expect(screen.getByLabelText('Name')).toHaveValue('Protein drink')
    expect(screen.getByLabelText('Save as food')).toBeChecked()
    fireEvent.input(screen.getByLabelText('Calories (kcal)'), { target: { value: '120' } })
    fireEvent.input(screen.getByLabelText('Protein (g)'), { target: { value: '25' } })
    fireEvent.input(screen.getByLabelText('Carbs (g)'), { target: { value: '3' } })
    fireEvent.input(screen.getByLabelText('Fat (g)'), { target: { value: '1.5' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onDone).toHaveBeenCalled())
    const created = foodsIn(foods).find((food) => food.name === 'Protein drink')
    expect(created).toMatchObject({ itemId: item })
    expect(entriesOn(log, TODAY)).toEqual([expect.objectContaining({ name: 'Protein drink', source: { kind: 'food', foodId: created?.id } })])
  })

  it('does not offer an Item whose Food exists, which appears as that Food', async () => {
    const { items, foods } = await setup()
    const item = items.seed('Protein drink')
    await foods.add({ ...schnitzelFields, name: 'Yotvata PRO coffee protein drink', itemId: item })
    search('protein drink')
    const foodsGroup = await screen.findByRole('region', { name: 'Foods' })
    expect(within(foodsGroup).getByText('Yotvata PRO coffee protein drink')).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Catalogue items' })).toBeNull()
  })
})

describe('LogScreen stock actions after logging a Food linked to an Item', () => {
  /** Renders the screen with a Protein drink Food linked to an Item in `state`, already logged once so it is a Recent. */
  const logLinked = async (state: ItemState) => {
    const foods = fakeFoods()
    const log = fakeLogStore()
    const items = fakeItems()
    const item = items.seed('Protein drink', undefined, state)
    const foodId = await foods.add({ ...schnitzelFields, name: 'Protein drink', itemId: item })
    await log.create({ ...schnitzel, name: 'Protein drink', source: { kind: 'food', foodId } })
    renderInAppBar(
      <>
        <LogScreen recipes={fakeRecipes()} log={log} foods={foods} items={items} day={TODAY} now={NOW} onDone={vi.fn()} />
        <SnackbarHost />
      </>,
    )
    return { items }
  }
  const relogOf = async (name: string) => within((await screen.findByText(name)).closest('li')!).getByRole('button', { name: /^Log .* now$/ })
  const stateOf = async (items: ReturnType<typeof fakeItems>) => (await listed(items, () => true))[0]!.state

  it('offers Running low for an Item that is enough, and tapping it sets that State', async () => {
    const { items } = await logLinked('enough')
    fireEvent.click(await relogOf('Protein drink'))
    expect(await screen.findByText('Logged Protein drink to Lunch')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Running low' }))
    await listed(items, (list) => list[0]?.state === 'running low')
  })

  it('offers Out for an Item that is running low, and tapping it sets that State', async () => {
    const { items } = await logLinked('running low')
    fireEvent.click(await relogOf('Protein drink'))
    await screen.findByText('Logged Protein drink to Lunch')
    expect(screen.queryByRole('button', { name: 'Running low' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Out' }))
    await listed(items, (list) => list[0]?.state === 'out')
  })

  it('offers no stock action for an Item that is out', async () => {
    await logLinked('out')
    fireEvent.click(await relogOf('Protein drink'))
    await screen.findByText('Logged Protein drink to Lunch')
    expect(screen.queryByRole('button', { name: 'Running low' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Out' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Undo' })).toBeInTheDocument()
  })

  it('leaves the State alone when the action is not tapped', async () => {
    const { items } = await logLinked('enough')
    fireEvent.click(await relogOf('Protein drink'))
    await screen.findByText('Logged Protein drink to Lunch')
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(await stateOf(items)).toBe('enough')
  })

  it('does not write a stale transition when the Item moved after the snackbar was offered', async () => {
    const { items } = await logLinked('enough')
    fireEvent.click(await relogOf('Protein drink'))
    await screen.findByText('Logged Protein drink to Lunch')
    const [item] = await listed(items, () => true)
    await items.setState(item!.id, 'out')
    await listed(items, (list) => list[0]?.state === 'out')
    await new Promise((resolve) => setTimeout(resolve, 0))
    fireEvent.click(screen.getByRole('button', { name: 'Running low' }))
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(await stateOf(items)).toBe('out')
  })

  it('replaces the snackbar with a failure when the State cannot be set', async () => {
    const { items } = await logLinked('enough')
    items.setState = async () => { throw new Error('offline') }
    fireEvent.click(await relogOf('Protein drink'))
    await screen.findByText('Logged Protein drink to Lunch')
    fireEvent.click(screen.getByRole('button', { name: 'Running low' }))
    expect(await screen.findByText('offline')).toBeInTheDocument()
  })

  it('shows the plain snackbar with Undo for a Food with no Item', async () => {
    await setup()
    fireEvent.click(await relogOf('Schnitzel plate'))
    await screen.findByText('Logged Schnitzel plate to Lunch')
    expect(screen.getByRole('button', { name: 'Undo' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Running low' })).toBeNull()
  })
})

describe('LogScreen stock actions on every path that logs a linked Food', () => {
  const BARCODE = core.barcode('7290000000042')
  const search = (text: string) => fireEvent.input(screen.getByLabelText('Search foods'), { target: { value: text } })
  /** A screen whose Protein drink Food is linked to an Item in `state` and has never been logged. */
  const linkedNeverLogged = async (state: ItemState = 'enough') => {
    const view = await setup({ withRecents: false })
    const item = view.items.seed('Protein drink', BARCODE, state)
    await view.foods.add({ ...schnitzelFields, name: 'Protein drink', itemId: item })
    return view
  }
  const expectStockAndUndo = async (stock: string) => {
    expect(await screen.findByText('Logged Protein drink to Lunch')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: stock })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Undo' })).toBeInTheDocument()
  }

  it('keeps Undo beside the stock action after Log now, and Undo takes the entry back', async () => {
    const foods = fakeFoods()
    const log = fakeLogStore()
    const items = fakeItems()
    const item = items.seed('Protein drink')
    const foodId = await foods.add({ ...schnitzelFields, name: 'Protein drink', itemId: item })
    await log.create({ ...schnitzel, name: 'Protein drink', source: { kind: 'food', foodId } })
    renderInAppBar(
      <>
        <LogScreen recipes={fakeRecipes()} log={log} foods={foods} items={items} day={TODAY} now={NOW} onDone={vi.fn()} />
        <SnackbarHost />
      </>,
    )
    const before = entriesOn(log, TODAY).length
    fireEvent.click(within((await screen.findByText('Protein drink')).closest('li')!).getByRole('button', { name: /^Log .* now$/ }))
    await expectStockAndUndo('Running low')
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    await waitFor(() => expect(entriesOn(log, TODAY)).toHaveLength(before))
  })

  it('offers the stock action after saving from the Servings step with a Food picked from search', async () => {
    const { items } = await linkedNeverLogged()
    search('protein')
    fireEvent.click(await within(await screen.findByRole('region', { name: 'Foods' })).findByText('Protein drink'))
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await expectStockAndUndo('Running low')
    fireEvent.click(screen.getByRole('button', { name: 'Running low' }))
    await listed(items, (list) => list[0]?.state === 'running low')
  })

  it('offers the stock action after saving from the Servings step with a scanned barcode', async () => {
    await linkedNeverLogged('running low')
    await screen.findByText('Protein drink')
    scannedBarcode = BARCODE
    fireEvent.click(screen.getByRole('button', { name: 'Scan' }))
    await screen.findByRole('heading', { name: 'Protein drink' })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await expectStockAndUndo('Out')
  })

  it('shows the plain snackbar after a Servings-step save when the Item is out', async () => {
    await linkedNeverLogged('out')
    search('protein')
    fireEvent.click(await within(await screen.findByRole('region', { name: 'Foods' })).findByText('Protein drink'))
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await screen.findByText('Logged Protein drink to Lunch')
    expect(screen.getByRole('button', { name: 'Undo' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Running low' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Out' })).toBeNull()
  })

  it('shows the plain snackbar after a Servings-step save of a Food with no Item', async () => {
    await setup()
    fireEvent.click(await screen.findByRole('button', { name: /^(?!Log ).*Schnitzel plate/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await screen.findByText('Logged Schnitzel plate to Lunch')
    expect(screen.getByRole('button', { name: 'Undo' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Running low' })).toBeNull()
  })

  it('offers the stock action after saving a new Food started from an Item', async () => {
    const { items } = await setup({ withRecents: false })
    items.seed('Protein drink')
    search('protein')
    fireEvent.click(await within(await screen.findByRole('region', { name: 'Catalogue items' })).findByText('Protein drink'))
    fireEvent.input(screen.getByLabelText('Calories (kcal)'), { target: { value: '120' } })
    fireEvent.input(screen.getByLabelText('Protein (g)'), { target: { value: '25' } })
    fireEvent.input(screen.getByLabelText('Carbs (g)'), { target: { value: '3' } })
    fireEvent.input(screen.getByLabelText('Fat (g)'), { target: { value: '1.5' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await expectStockAndUndo('Running low')
  })

  it('shows the plain snackbar after a scanned Servings-step save when the Item is out', async () => {
    await linkedNeverLogged('out')
    await screen.findByText('Protein drink')
    scannedBarcode = BARCODE
    fireEvent.click(screen.getByRole('button', { name: 'Scan' }))
    await screen.findByRole('heading', { name: 'Protein drink' })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await screen.findByText('Logged Protein drink to Lunch')
    expect(screen.getByRole('button', { name: 'Undo' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Running low' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Out' })).toBeNull()
  })

  it('shows the plain snackbar after saving a Food with no Item picked from the Recents list', async () => {
    const { foods } = await setup({ withRecents: false })
    await foods.add({ ...schnitzelFields, name: 'Protein drink' })
    fireEvent.click(await screen.findByRole('button', { name: /^(?!Log ).*Protein drink/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await screen.findByText('Logged Protein drink to Lunch')
    expect(screen.getByRole('button', { name: 'Undo' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Running low' })).toBeNull()
  })

  it('shows the plain snackbar after saving a new Food started from an Item that is out', async () => {
    const { items } = await setup({ withRecents: false })
    items.seed('Protein drink', undefined, 'out')
    search('protein')
    fireEvent.click(await within(await screen.findByRole('region', { name: 'Catalogue items' })).findByText('Protein drink'))
    fireEvent.input(screen.getByLabelText('Calories (kcal)'), { target: { value: '120' } })
    fireEvent.input(screen.getByLabelText('Protein (g)'), { target: { value: '25' } })
    fireEvent.input(screen.getByLabelText('Carbs (g)'), { target: { value: '3' } })
    fireEvent.input(screen.getByLabelText('Fat (g)'), { target: { value: '1.5' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await screen.findByText('Logged Protein drink to Lunch')
    expect(screen.getByRole('button', { name: 'Undo' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Running low' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Out' })).toBeNull()
  })

  describe('from an estimate link that matches an existing Food', () => {
    const link: EstimateLink = { name: 'Protein drink', place: 'Canteen', kcal: '120', proteinG: '25', carbsG: '3', fatG: '1.5', servings: '1', estimated: false }
    async function openLink(existing: { itemId?: core.ItemId }) {
      const foods: Foods = fakeFoods()
      const items = fakeItems()
      const itemId = items.seed('Protein drink')
      await foods.add({ ...schnitzelFields, name: 'Protein drink', ...(existing.itemId !== undefined && { itemId }) })
      renderInAppBar(
        <>
          <LogScreen recipes={fakeRecipes()} log={fakeLogStore()} foods={foods} items={items} day={TODAY} now={NOW} onDone={vi.fn()} estimate={link} />
          <SnackbarHost />
        </>,
      )
      fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    }

    it("offers the existing Food's Item's stock action beside Undo", async () => {
      await openLink({ itemId: core.itemId('linked') })
      await expectStockAndUndo('Running low')
    })

    it('shows the plain snackbar when the existing Food has no Item', async () => {
      await openLink({})
      await screen.findByText('Logged Protein drink to Lunch')
      expect(screen.getByRole('button', { name: 'Undo' })).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Running low' })).toBeNull()
    })
  })
})

describe('LogScreen Food prefilled from a barcode', () => {
  const BARCODE = core.barcode('7290000000001')
  const search = (text: string) => fireEvent.input(screen.getByLabelText('Search foods'), { target: { value: text } })
  const known: ProductLookup = async () => ({
    name: 'Yotvata PRO',
    servingLabel: '250 ml',
    perServing: { kcal: '120', proteinG: '25', carbsG: '3', fatG: '1.5' },
  })

  async function openItem(lookUpProduct: ProductLookup | undefined, barcode: core.Barcode | readonly core.Barcode[] | null = BARCODE) {
    const view = await setup({ withRecents: false, lookUpProduct })
    view.items.seed('Protein drink', barcode ?? undefined)
    search('protein')
    fireEvent.click(await within(await screen.findByRole('region', { name: 'Catalogue items' })).findByText('Protein drink'))
    return view
  }

  it('fills the name, serving label and Nutrition from what the barcode is known to be, marked Estimated', async () => {
    const lookUp = vi.fn(known)
    await openItem(lookUp)
    await waitFor(() => expect(screen.getByLabelText('Name')).toHaveValue('Yotvata PRO'))
    expect(lookUp).toHaveBeenCalledWith(BARCODE)
    expect(screen.getByLabelText('Serving label (optional)')).toHaveValue('250 ml')
    expect(screen.getByLabelText('Calories (kcal)')).toHaveValue(120)
    expect(screen.getByLabelText('Protein (g)')).toHaveValue(25)
    expect(screen.getByLabelText('Carbs (g)')).toHaveValue(3)
    expect(screen.getByLabelText('Fat (g)')).toHaveValue(1.5)
    expect(screen.getByLabelText('Estimated')).toBeChecked()
  })

  it("looks up the first of an Item's barcodes when it is picked from search", async () => {
    const lookUp = vi.fn(known)
    await openItem(lookUp, [BARCODE, core.barcode('7290000000002')])
    await waitFor(() => expect(lookUp).toHaveBeenCalledTimes(1))
    expect(lookUp).toHaveBeenCalledWith(BARCODE)
  })

  it('saves the prefilled values as an Estimated Food, edited first when the Member changes them', async () => {
    const { foods, onDone } = await openItem(known)
    await waitFor(() => expect(screen.getByLabelText('Name')).toHaveValue('Yotvata PRO'))
    fireEvent.input(screen.getByLabelText('Calories (kcal)'), { target: { value: '130' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onDone).toHaveBeenCalled())
    expect(foodsIn(foods).find((food) => food.name === 'Yotvata PRO')).toMatchObject({
      servingLabel: '250 ml',
      estimated: true,
      perServing: { kcal: 130, proteinG: 25, carbsG: 3, fatG: 1.5 },
      itemId: expect.stringContaining('item-'),
    })
  })

  it('keeps what the Member typed while the lookup was still out', async () => {
    let answer: (found: Awaited<ReturnType<ProductLookup>>) => void = () => {}
    await openItem(() => new Promise((resolve) => (answer = resolve)))
    fireEvent.input(screen.getByLabelText('Name'), { target: { value: 'My shake' } })
    fireEvent.input(screen.getByLabelText('Calories (kcal)'), { target: { value: '99' } })
    answer({ name: 'Yotvata PRO', perServing: { kcal: '120', proteinG: '25', carbsG: '3', fatG: '1.5' } })
    await waitFor(() => expect(screen.getByLabelText('Protein (g)')).toHaveValue(25))
    expect(screen.getByLabelText('Name')).toHaveValue('My shake')
    expect(screen.getByLabelText('Calories (kcal)')).toHaveValue(99)
  })

  it('keeps Estimated as the Member set it while the lookup was still out', async () => {
    let answer: (found: Awaited<ReturnType<ProductLookup>>) => void = () => {}
    await openItem(() => new Promise((resolve) => (answer = resolve)))
    fireEvent.click(screen.getByLabelText('Estimated'))
    fireEvent.click(screen.getByLabelText('Estimated'))
    answer({ name: 'Yotvata PRO', perServing: { kcal: '120', proteinG: '25', carbsG: '3', fatG: '1.5' } })
    await waitFor(() => expect(screen.getByLabelText('Protein (g)')).toHaveValue(25))
    expect(screen.getByLabelText('Estimated')).not.toBeChecked()
  })

  it('leaves the fields empty with a note when the barcode is not known', async () => {
    await openItem(async () => undefined)
    expect(await screen.findByText('Open Food Facts does not know this barcode.')).toBeInTheDocument()
    expect(screen.getByLabelText('Name')).toHaveValue('Protein drink')
    expect(screen.getByLabelText('Calories (kcal)')).toHaveValue(null)
    expect(screen.getByLabelText('Estimated')).not.toBeChecked()
  })

  it('leaves the fields empty with a note when the lookup fails', async () => {
    await openItem(async () => Promise.reject(new TypeError('offline')))
    expect(await screen.findByText('Could not reach Open Food Facts.')).toBeInTheDocument()
    expect(screen.getByLabelText('Calories (kcal)')).toHaveValue(null)
  })

  it('lets Back leave without asking when only the late prefill filled the form', async () => {
    await openItem(known)
    await waitFor(() => expect(screen.getByLabelText('Name')).toHaveValue('Yotvata PRO'))
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    expect(noDialogOpen()).toBe(true)
  })

  it('still asks before Back once the Member types after the prefill', async () => {
    await openItem(known)
    await waitFor(() => expect(screen.getByLabelText('Name')).toHaveValue('Yotvata PRO'))
    fireEvent.input(screen.getByLabelText('Name'), { target: { value: 'Mine' } })
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    expect(discardDialog()).toBeInTheDocument()
  })

  it('does not look anything up for an Item without a barcode', async () => {
    const lookUp = vi.fn(known)
    await openItem(lookUp, null)
    expect(lookUp).not.toHaveBeenCalled()
    expect(screen.queryByText(/Open Food Facts/)).toBeNull()
  })
})

/** The barcode the stand-in scanner reads when its button is tapped. */
let scannedBarcode: string = ''
vi.mock('household-ui/scan/ScanEntry.tsx', () => ({
  ScanEntry: ({ onScan }: { onScan: (barcode: core.Barcode) => void }) => (
    <button type="button" onClick={() => onScan(core.barcode(scannedBarcode))}>
      Scan
    </button>
  ),
}))

describe('LogScreen scanning a barcode', () => {
  const BARCODE = core.barcode('7290000000001')
  const scan = (barcode: core.Barcode) => {
    scannedBarcode = barcode
    fireEvent.click(screen.getByRole('button', { name: 'Scan' }))
  }

  it('opens the confirm step of the Food of the Item that has the barcode', async () => {
    const { foods, items } = await setup({ withRecents: false })
    const item = items.seed('Protein drink', BARCODE)
    await foods.add({ ...schnitzelFields, name: 'Yotvata PRO', itemId: item })
    await screen.findByText('Yotvata PRO')
    scan(BARCODE)
    expect(await screen.findByRole('heading', { name: 'Yotvata PRO' })).toBeInTheDocument()
    expect(screen.getByLabelText('Servings')).toBeInTheDocument()
  })

  it('opens the Food of an Item whose second barcode was scanned', async () => {
    const second = core.barcode('7290000000002')
    const { foods, items } = await setup({ withRecents: false })
    const item = items.seed('Protein drink', [BARCODE, second])
    await foods.add({ ...schnitzelFields, name: 'Yotvata PRO', itemId: item })
    await screen.findByText('Yotvata PRO')
    scan(second)
    expect(await screen.findByRole('heading', { name: 'Yotvata PRO' })).toBeInTheDocument()
    expect(screen.getByLabelText('Servings')).toBeInTheDocument()
  })

  it('starts a Food for an Item with no Food from its second barcode, looked up by the scanned one', async () => {
    const second = core.barcode('7290000000002')
    const lookUpProduct = vi.fn<ProductLookup>(async () => ({ name: 'Yotvata PRO', perServing: { kcal: '120', proteinG: '25', carbsG: '3', fatG: '1.5' } }))
    const { foods, items, onDone } = await setup({ withRecents: false, lookUpProduct })
    const item = items.seed('Protein drink', [BARCODE, second])
    scan(second)
    expect(await screen.findByText(/Prefilled from Open Food Facts/)).toBeInTheDocument()
    expect(lookUpProduct).toHaveBeenCalledWith(second)
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onDone).toHaveBeenCalled())
    expect(foodsIn(foods).find((food) => food.name === 'Yotvata PRO')).toMatchObject({ itemId: item })
  })

  it('opens a new Food form linked to an Item with no Food, prefilled as from search', async () => {
    const lookUpProduct: ProductLookup = async () => ({ name: 'Yotvata PRO', perServing: { kcal: '120', proteinG: '25', carbsG: '3', fatG: '1.5' } })
    const { foods, items, onDone } = await setup({ withRecents: false, lookUpProduct })
    const item = items.seed('Protein drink', BARCODE)
    scan(BARCODE)
    expect(await screen.findByText(/Prefilled from Open Food Facts/)).toBeInTheDocument()
    expect(screen.getByLabelText('Save as food')).toBeChecked()
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onDone).toHaveBeenCalled())
    expect(foodsIn(foods).find((food) => food.name === 'Yotvata PRO')).toMatchObject({ itemId: item })
  })

  it('starts a new Food linked to the Item added for the barcode once it has loaded', async () => {
    const { foods, items, onDone } = await setup({ withRecents: false, newItem: core.itemId('item-1') })
    const item = items.seed('Protein drink', BARCODE)
    expect(await screen.findByLabelText('Name')).toHaveValue('Protein drink')
    expect(screen.getByLabelText('Save as food')).toBeChecked()
    fireEvent.input(screen.getByLabelText('Calories (kcal)'), { target: { value: '120' } })
    fireEvent.input(screen.getByLabelText('Protein (g)'), { target: { value: '25' } })
    fireEvent.input(screen.getByLabelText('Carbs (g)'), { target: { value: '3' } })
    fireEvent.input(screen.getByLabelText('Fat (g)'), { target: { value: '1.5' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onDone).toHaveBeenCalled())
    expect(foodsIn(foods).find((food) => food.name === 'Protein drink')).toMatchObject({ itemId: item })
  })

  it('holds a scan made before the Items have loaded until they have', async () => {
    const { foods, items } = await setup({ withRecents: false, holdItems: true })
    const item = items.seed('Protein drink', BARCODE)
    await foods.add({ ...schnitzelFields, name: 'Yotvata PRO', itemId: item })
    scan(BARCODE)
    expect(screen.queryByText('No Catalogue item has this barcode.')).toBeNull()
    act(() => items.release())
    expect(await screen.findByRole('heading', { name: 'Yotvata PRO' })).toBeInTheDocument()
  })

  it('opens the existing Food, not a second one, for a returned Item that already has a Food', async () => {
    const onNewItemStarted = vi.fn()
    const { foods, items } = await setup({ withRecents: false, newItem: core.itemId('item-1'), onNewItemStarted })
    const item = items.seed('Protein drink', BARCODE)
    await foods.add({ ...schnitzelFields, name: 'Yotvata PRO', itemId: item })
    expect(await screen.findByRole('heading', { name: 'Yotvata PRO' })).toBeInTheDocument()
    expect(onNewItemStarted).toHaveBeenCalledTimes(1)
  })

  describe('a barcode no Item has', () => {
    const known: ProductLookup = async () => ({ name: 'Yotvata PRO', servingLabel: '250 ml', perServing: { kcal: '120', proteinG: '25', carbsG: '3', fatG: '1.5' } })

    it('Add to Catalogue hands the barcode to the Catalogue', async () => {
      const onAddToCatalogue = vi.fn()
      await setup({ withRecents: false, onAddToCatalogue })
      scan(BARCODE)
      fireEvent.click(await screen.findByRole('button', { name: 'Add to Catalogue' }))
      expect(onAddToCatalogue).toHaveBeenCalledWith(BARCODE)
    })

    it('Just look it up opens a Quick Entry prefilled from Open Food Facts, saving nothing else', async () => {
      const { foods } = await setup({ withRecents: false, lookUpProduct: known })
      scan(BARCODE)
      fireEvent.click(await screen.findByRole('button', { name: 'Just look it up' }))
      await waitFor(() => expect(screen.getByLabelText('Name')).toHaveValue('Yotvata PRO'))
      expect(screen.getByLabelText('Calories (kcal)')).toHaveValue(120)
      expect(screen.getByLabelText('Save as food')).not.toBeChecked()
      expect(foodsIn(foods)).toHaveLength(1)
    })

    it('opens an empty Quick Entry when Open Food Facts does not know the barcode', async () => {
      await setup({ withRecents: false, lookUpProduct: async () => undefined })
      scan(BARCODE)
      fireEvent.click(await screen.findByRole('button', { name: 'Just look it up' }))
      expect(await screen.findByText('Open Food Facts does not know this barcode.')).toBeInTheDocument()
      expect(screen.getByLabelText('Name')).toHaveValue('')
      expect(screen.getByLabelText('Calories (kcal)')).toHaveValue(null)
    })
  })
})

describe('LogScreen opened from a recipe link', () => {
  const recipe = {
    name: 'Pancakes',
    perServing: { kcal: kcal(300), proteinG: grams(10), carbsG: grams(40), fatG: grams(8) },
    estimated: false,
  }

  it('opens on the confirm step for the Recipe, and 0.5 Servings logs half its per-Serving Nutrition as a Quick Entry', async () => {
    const log: LogStore = fakeLogStore()
    const onDone = vi.fn()
    renderInAppBar(<LogScreen recipes={fakeRecipes()} log={log} foods={fakeFoods()} items={fakeItems()} day={TODAY} now={NOW} onDone={onDone} recipe={recipe} />)
    expect(screen.getByRole('heading', { name: 'Pancakes' })).toBeInTheDocument()
    fireEvent.input(screen.getByLabelText('Servings'), { target: { value: '0.5' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onDone).toHaveBeenCalled())
    expect(entriesOn(log, TODAY)).toEqual([
      expect.objectContaining({ name: 'Pancakes', source: { kind: 'quick' }, servings: 0.5, nutrition: { kcal: 150, proteinG: 5, carbsG: 20, fatG: 4 } }),
    ])
  })

  it('keeps an estimated Recipe\'s Nutrition estimated on the entry', async () => {
    const log: LogStore = fakeLogStore()
    const onDone = vi.fn()
    renderInAppBar(<LogScreen recipes={fakeRecipes()} log={log} foods={fakeFoods()} items={fakeItems()} day={TODAY} now={NOW} onDone={onDone} recipe={{ ...recipe, estimated: true }} />)
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onDone).toHaveBeenCalled())
    expect(entriesOn(log, TODAY)[0]).toMatchObject({ estimated: true })
  })
})

describe('LogScreen search finds Recipes', () => {
  const pancakeNutrition = { perServing: { kcal: kcal(300), proteinG: grams(10), carbsG: grams(40), fatG: grams(8) }, kind: 'source' as const }

  function setupWithRecipes() {
    const recipes = fakeRecipes()
    const log: LogStore = fakeLogStore()
    const onDone = vi.fn()
    renderInAppBar(<><LogScreen log={log} foods={fakeFoods()} items={fakeItems()} recipes={recipes} day={TODAY} now={NOW} onDone={onDone} /><SnackbarHost /></>)
    return { recipes, log, onDone }
  }

  it('lists a Recipe that has Nutrition beside the Foods, and not one without', async () => {
    const { recipes } = setupWithRecipes()
    recipes.seed({ title: 'Pancakes', servings: 4, nutrition: pancakeNutrition })
    recipes.seed({ title: 'Pancake syrup' })
    fireEvent.input(await screen.findByLabelText('Search foods'), { target: { value: 'pancake' } })
    const section = await screen.findByRole('region', { name: 'Recipes' })
    expect(within(section).getByText('Pancakes')).toBeInTheDocument()
    expect(within(section).queryByText('Pancake syrup')).not.toBeInTheDocument()
  })

  it('lists a Recipe whose Nutrition is added up from its Ingredients\' Foods', async () => {
    const recipes = fakeRecipes()
    const foods = fakeFoods()
    const items = fakeItems()
    const flour = items.seed('Flour')
    await foods.add({ name: 'Flour', perServing: { kcal: kcal(100), proteinG: grams(3), carbsG: grams(20), fatG: grams(1) }, estimated: false, itemId: flour })
    recipes.seed({ title: 'Dough', servings: 1, ingredients: [{ name: 'Flour', itemId: flour, quantity: 2, unit: 'piece' }] })
    renderInAppBar(<LogScreen log={fakeLogStore()} foods={foods} items={items} recipes={recipes} day={TODAY} now={NOW} onDone={vi.fn()} />)
    fireEvent.input(await screen.findByLabelText('Search foods'), { target: { value: 'dough' } })
    expect(within(await screen.findByRole('region', { name: 'Recipes' })).getByText('Dough')).toBeInTheDocument()
  })

  it('lists no Recipes section when none match', async () => {
    const { recipes } = setupWithRecipes()
    recipes.seed({ title: 'Pancakes', servings: 4, nutrition: pancakeNutrition })
    fireEvent.input(await screen.findByLabelText('Search foods'), { target: { value: 'soup' } })
    expect(screen.queryByRole('region', { name: 'Recipes' })).not.toBeInTheDocument()
  })

  it('logs a picked Recipe with Servings as the Log link does: a Quick Entry in fractional Servings', async () => {
    const { recipes, log, onDone } = setupWithRecipes()
    recipes.seed({ title: 'Pancakes', servings: 4, nutrition: pancakeNutrition })
    fireEvent.input(await screen.findByLabelText('Search foods'), { target: { value: 'pancake' } })
    fireEvent.click(within(await screen.findByRole('region', { name: 'Recipes' })).getByText('Pancakes'))
    fireEvent.input(screen.getByLabelText('Servings'), { target: { value: '0.5' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onDone).toHaveBeenCalled())
    expect(entriesOn(log, TODAY)).toEqual([
      expect.objectContaining({ name: 'Pancakes', source: { kind: 'quick' }, servings: 0.5, nutrition: { kcal: 150, proteinG: 5, carbsG: 20, fatG: 4 } }),
    ])
  })

  it('keeps an estimated Recipe\'s Nutrition estimated on the entry', async () => {
    const { recipes, log, onDone } = setupWithRecipes()
    recipes.seed({ title: 'Pancakes', servings: 4, nutrition: { ...pancakeNutrition, kind: 'estimate' } })
    fireEvent.input(await screen.findByLabelText('Search foods'), { target: { value: 'pancake' } })
    fireEvent.click(within(await screen.findByRole('region', { name: 'Recipes' })).getByText('Pancakes'))
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onDone).toHaveBeenCalled())
    expect(entriesOn(log, TODAY)[0]).toMatchObject({ estimated: true })
  })
})

describe('LogScreen logging a Recipe with no Servings', () => {
  const nutritionOf = { perServing: { kcal: kcal(300), proteinG: grams(10), carbsG: grams(40), fatG: grams(8) }, kind: 'source' as const }

  async function pickPancakes() {
    const recipes = fakeRecipes()
    const id = recipes.seed({ title: 'Pancakes', nutrition: nutritionOf })
    const log: LogStore = fakeLogStore()
    const onDone = vi.fn()
    renderInAppBar(<><LogScreen log={log} foods={fakeFoods()} items={fakeItems()} recipes={recipes} day={TODAY} now={NOW} onDone={onDone} /><SnackbarHost /></>)
    fireEvent.input(await screen.findByLabelText('Search foods'), { target: { value: 'pancake' } })
    fireEvent.click(within(await screen.findByRole('region', { name: 'Recipes' })).getByText('Pancakes'))
    return { recipes, id, log, onDone }
  }

  it('asks for the Servings first, saves them on the Recipe, then goes on to confirm', async () => {
    const { recipes, id } = await pickPancakes()
    expect(screen.queryByLabelText('Servings')).not.toBeInTheDocument()
    fireEvent.input(screen.getByLabelText('Recipe servings'), { target: { value: '4' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save and log' }))
    expect(await screen.findByLabelText('Servings')).toBeInTheDocument()
    const saved = await new Promise<readonly { id: string; recipe: { servings?: number } }[]>((resolve) => recipes.watch(resolve))
    expect(saved.find((entry) => entry.id === id)?.recipe.servings).toBe(4)
  })

  it('does not go on until the Servings are a whole number above zero', async () => {
    await pickPancakes()
    const save = screen.getByRole('button', { name: 'Save and log' })
    expect(save).toBeDisabled()
    fireEvent.input(screen.getByLabelText('Recipe servings'), { target: { value: '2.5' } })
    expect(save).toBeDisabled()
    fireEvent.input(screen.getByLabelText('Recipe servings'), { target: { value: '0' } })
    expect(save).toBeDisabled()
  })

  it('logs the Recipe once confirmed, as it does one that had Servings', async () => {
    const { log, onDone } = await pickPancakes()
    fireEvent.input(screen.getByLabelText('Recipe servings'), { target: { value: '4' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save and log' }))
    fireEvent.input(await screen.findByLabelText('Servings'), { target: { value: '0.5' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onDone).toHaveBeenCalled())
    expect(entriesOn(log, TODAY)).toEqual([
      expect.objectContaining({ name: 'Pancakes', source: { kind: 'quick' }, servings: 0.5, nutrition: { kcal: 150, proteinG: 5, carbsG: 20, fatG: 4 } }),
    ])
  })

  it('confirms with the Nutrition the Servings make computable, not the estimate shown before them, as the Log link does', async () => {
    const recipes = fakeRecipes()
    const foods = fakeFoods()
    const items = fakeItems()
    const flour = items.seed('Flour')
    await foods.add({ name: 'Flour', perServing: { kcal: kcal(100), proteinG: grams(3), carbsG: grams(20), fatG: grams(1) }, estimated: false, itemId: flour })
    recipes.seed({ title: 'Dough', nutrition: { ...nutritionOf, kind: 'estimate' }, ingredients: [{ name: 'Flour', itemId: flour, quantity: 4, unit: 'piece' }] })
    const log: LogStore = fakeLogStore()
    const onDone = vi.fn()
    renderInAppBar(<LogScreen log={log} foods={foods} items={items} recipes={recipes} day={TODAY} now={NOW} onDone={onDone} />)
    fireEvent.input(await screen.findByLabelText('Search foods'), { target: { value: 'dough' } })
    fireEvent.click(within(await screen.findByRole('region', { name: 'Recipes' })).getByText('Dough'))
    fireEvent.input(screen.getByLabelText('Recipe servings'), { target: { value: '4' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save and log' }))
    await screen.findByLabelText('Servings')
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onDone).toHaveBeenCalled())
    const [entry] = entriesOn(log, TODAY)
    expect(entry).toEqual(expect.objectContaining({ name: 'Dough', nutrition: { kcal: 100, proteinG: 3, carbsG: 20, fatG: 1 } }))
    expect(entry).not.toHaveProperty('estimated', true)
  })

  it('goes on to confirm without waiting for the server to answer the Servings write', async () => {
    const { recipes } = await pickPancakes()
    vi.spyOn(recipes, 'setServings').mockReturnValue(new Promise(() => {}))
    fireEvent.input(screen.getByLabelText('Recipe servings'), { target: { value: '4' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save and log' }))
    expect(await screen.findByLabelText('Servings')).toBeInTheDocument()
  })

  it('says so, and still goes on, when the server refuses the Servings', async () => {
    const { recipes } = await pickPancakes()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(recipes, 'setServings').mockRejectedValue(new Error('refused'))
    fireEvent.input(screen.getByLabelText('Recipe servings'), { target: { value: '4' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save and log' }))
    expect(await screen.findByLabelText('Servings')).toBeInTheDocument()
    expect(await screen.findByText('Could not save the recipe\'s servings.')).toBeInTheDocument()
  })
})

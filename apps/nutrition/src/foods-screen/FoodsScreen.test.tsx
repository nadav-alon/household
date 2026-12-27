import { useState } from 'preact/hooks'
import { core, nutrition } from 'data-platform'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/preact'
import { SnackbarHost } from 'household-ui/ui/Snackbar.tsx'
import { resetSnackbar } from 'household-ui/testing/snackbar.ts'
import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import type { Foods as FoodsPort } from '../foods/foods.ts'
import { fakeFoods } from '../foods/fake-foods.ts'
import { apple, listed, schnitzel } from '../foods/foods.contract.ts'
import { chooseInDiscardDialog, discardDialog, expectNotOnDialogEntry, noDialogOpen } from '../test/discard-dialog.ts'
import { expectNoBack, expectOneBackInAppBar, renderInAppBar } from '../test/render-in-app-bar.tsx'
import { closingTheTabIsWarned } from '../test/unload-warning.ts'
import { cssRule, matchesWideRule } from '../test/css-rule.ts'
import { expectKitCheckbox } from '../test/kit-checkbox.ts'
import { clearKitSearchBar, expectKitSearchBar } from '../test/kit-search-bar.ts'
import type { ProductLookup } from '../open-food-facts/open-food-facts.ts'
import { FoodsScreen } from './FoodsScreen.tsx'

/** The FoodsScreen with the open form kept in state, as the router keeps it in the URL. */
function Foods({ foods: port, lookUpProduct }: { foods: FoodsPort; lookUpProduct?: ProductLookup }) {
  const [form, setForm] = useState<'new' | nutrition.FoodId | undefined>()
  return <FoodsScreen foods={port} form={form} onOpenForm={setForm} onCloseForm={() => setForm(undefined)} lookUpProduct={lookUpProduct} />
}

describe('FoodsScreen list', () => {
  it('lists live Foods by name with place and per-Serving kcal and protein, and marks Estimated ones', async () => {
    const foods = fakeFoods()
    await foods.add(schnitzel)
    await foods.add(apple)
    renderInAppBar(<Foods foods={foods} />)
    const items = await screen.findAllByRole('listitem')
    expect(items).toHaveLength(2)
    expect(items[0]).toHaveTextContent('Apple')
    expect(items[0]).toHaveTextContent('95 kcal · 0.5 g protein')
    expect(items[0]).not.toHaveTextContent('Estimated')
    expect(items[1]).toHaveTextContent('Canteen schnitzel')
    expect(items[1]).toHaveTextContent('Work canteen · 620 kcal · 34 g protein')
    expect(items[1]).toHaveTextContent('Estimated')
    expect(within(items[1]).getByText('Estimated')).toHaveClass('estimated-mark')
    const rule = cssRule('.estimated-mark')
    expect(rule).toContain('color: var(--md-sys-color-on-surface-variant)')
    expect(rule).toContain('var(--md-sys-typescale-label-small-size)')
    expect(rule).toContain('var(--md-sys-typescale-label-small-line-height)')
    expect(rule).toContain('var(--md-sys-typescale-label-small-weight)')
    expect(rule).toContain('var(--md-sys-typescale-label-small-tracking)')
  })

  it('rounds the kcal and protein of a row to one decimal', async () => {
    const foods = fakeFoods()
    await foods.add({ ...apple, perServing: { ...apple.perServing, kcal: nutrition.kcal(95.04), proteinG: nutrition.grams(12.34) } })
    renderInAppBar(<Foods foods={foods} />)
    expect(await screen.findByText('95 kcal · 12.3 g protein')).toBeInTheDocument()
  })

  it('says so when there are no Foods', async () => {
    renderInAppBar(<Foods foods={fakeFoods()} />)
    expect(await screen.findByText('No foods yet.')).toHaveClass('supporting-text')
  })

  it('shows a listing failure', async () => {
    const foods: FoodsPort = {
      ...fakeFoods(),
      watch(_listener, onError) {
        onError?.(new Error('boom'))
        return () => {}
      },
    }
    renderInAppBar(<Foods foods={foods} />)
    expect(await screen.findByRole('alert')).toHaveTextContent('boom')
  })
})

describe('FoodsScreen search', () => {
  async function searched(query: string) {
    const foods = fakeFoods()
    await foods.add(schnitzel)
    await foods.add(apple)
    renderInAppBar(<Foods foods={foods} />)
    await screen.findAllByRole('listitem')
    fireEvent.input(screen.getByLabelText('Search foods'), { target: { value: query } })
  }

  it('searches through the kit search bar, and clearing it restores the list', async () => {
    await searched('APP')
    expectKitSearchBar(screen.getByLabelText('Search foods'))
    expect(screen.getByLabelText('Search foods')).toHaveAttribute('placeholder', 'Search foods')
    expect(screen.getAllByRole('listitem')).toHaveLength(1)
    clearKitSearchBar()
    expect(screen.getByLabelText('Search foods')).toHaveValue('')
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
  })

  it('filters by name, ignoring case', async () => {
    await searched('APP')
    expect(screen.getAllByRole('listitem')).toHaveLength(1)
    expect(screen.getByRole('listitem')).toHaveTextContent('Apple')
  })

  it('filters by place', async () => {
    await searched('canteen')
    expect(screen.getAllByRole('listitem')).toHaveLength(1)
    expect(screen.getByRole('listitem')).toHaveTextContent('Canteen schnitzel')
  })

  it('says so when nothing matches', async () => {
    await searched('pizza')
    expect(screen.queryByRole('listitem')).toBeNull()
    expect(screen.getByText('No foods match.')).toHaveClass('supporting-text')
  })
})

function fill(label: string, value: string) {
  fireEvent.input(screen.getByLabelText(label), { target: { value } })
}

/** The Per serving subheading is followed directly by Calories, Protein, Carbs and Fat, in that order. */
function expectPerServingSubheading() {
  let next = screen.getByRole('heading', { name: 'Per serving' }).nextElementSibling
  for (const label of ['Calories (kcal)', 'Protein (g)', 'Carbs (g)', 'Fat (g)']) {
    expect(next?.contains(screen.getByLabelText(label))).toBe(true)
    next = next?.nextElementSibling ?? null
  }
}

function fillNutrition(kcal: string, protein: string, carbs: string, fat: string) {
  fill('Calories (kcal)', kcal)
  fill('Protein (g)', protein)
  fill('Carbs (g)', carbs)
  fill('Fat (g)', fat)
}

describe('FoodsScreen add', () => {
  it('shows Add food as an extended FAB, a direct child of the screen', async () => {
    const foods = fakeFoods()
    await foods.add(apple)
    renderInAppBar(<Foods foods={foods} />)
    const add = await screen.findByRole('button', { name: 'Add food' })
    expect(add).toHaveClass('ui-fab', 'ui-fab--extended')
    expect(add.parentElement).toHaveClass('foods')
  })

  it('puts a Per serving subheading directly above the four nutrition fields', async () => {
    renderInAppBar(<Foods foods={fakeFoods()} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Add food' }))
    expectPerServingSubheading()
  })

  it('aligns Save to the end on wide windows', async () => {
    renderInAppBar(<Foods foods={fakeFoods()} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Add food' }))
    expect(matchesWideRule(screen.getByRole('button', { name: 'Save' }))).toBe(true)
  })

  it('saves a new Food from the form and returns to the list showing it', async () => {
    const foods = fakeFoods()
    renderInAppBar(<Foods foods={foods} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Add food' }))
    fill('Name', ' Falafel ')
    fill('Place (optional)', 'Corner stall')
    fill('Serving label (optional)', '1 pita')
    fillNutrition('450', '15', '55', '18')
    fireEvent.click(screen.getByLabelText('Estimated'))
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    const row = await screen.findByRole('listitem')
    expect(row).toHaveTextContent('Falafel')
    expect(row).toHaveTextContent('Corner stall · 450 kcal · 15 g protein')
    expect(row).toHaveTextContent('Estimated')
    expect(await listed(foods)).toEqual([
      expect.objectContaining({
        name: 'Falafel',
        place: 'Corner stall',
        servingLabel: '1 pita',
        perServing: { kcal: 450, proteinG: 15, carbsG: 55, fatG: 18 },
        estimated: true,
      }),
    ])
  })

  it('saves a Drink with its ml per Serving, and leaves the field off a Food that is not one', async () => {
    const foods = fakeFoods()
    renderInAppBar(<Foods foods={foods} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Add food' }))
    fill('Name', 'Cola')
    fillNutrition('139', '0', '35', '0')
    fill('ml per serving (optional)', '330')
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await screen.findByRole('listitem')
    expect(await listed(foods)).toEqual([expect.objectContaining({ name: 'Cola', mlPerServing: 330 })])
  })

  it('saves the grams per Serving, and leaves the field off a Food given none', async () => {
    const foods = fakeFoods()
    renderInAppBar(<Foods foods={foods} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Add food' }))
    fill('Name', 'Rice')
    fillNutrition('260', '5', '57', '0')
    fill('grams per serving (optional)', '200')
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await screen.findByRole('listitem')
    fireEvent.click(screen.getByRole('button', { name: 'Add food' }))
    fill('Name', 'Apple')
    fillNutrition('95', '0', '25', '0')
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(2))
    const [appleFood, rice] = await listed(foods)
    expect(rice?.gramsPerServing).toBe(200)
    expect(appleFood).not.toHaveProperty('gramsPerServing')
  })

  it('styles a field hint as supporting text under its field', async () => {
    renderInAppBar(<Foods foods={fakeFoods()} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Add food' }))
    expect(screen.getByText('Counts toward Hydration when logged.')).toHaveClass('field-hint')
    const rule = cssRule('.stack .field-hint')
    expect(rule).toContain('margin: calc(var(--md-sys-spacing-1) - var(--md-sys-spacing-4))')
    expect(rule).toContain('color: var(--md-sys-color-on-surface-variant)')
    for (const property of ['size', 'line-height', 'weight', 'tracking']) {
      expect(rule).toContain(`var(--md-sys-typescale-body-medium-${property})`)
    }
  })

  it('says ml per Serving is what counts a Food toward Hydration', async () => {
    renderInAppBar(<Foods foods={fakeFoods()} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Add food' }))
    expect(screen.getByLabelText('ml per serving (optional)')).toHaveAccessibleDescription('Counts toward Hydration when logged.')
  })

  it('shows every message when Save is tapped on an empty form', async () => {
    const foods = fakeFoods()
    const add = vi.spyOn(foods, 'add')
    renderInAppBar(<Foods foods={foods} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Add food' }))
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByText('Enter a name.')).toBeInTheDocument()
    expect(screen.getAllByText('Enter a number, zero or more.')).toHaveLength(4)
    expect(add).not.toHaveBeenCalled()
  })

  it('scrolls the first invalid field into view and focuses it when Save fails', async () => {
    const scrolled = vi.fn()
    Element.prototype.scrollIntoView = scrolled
    onTestFinished(() => {
      delete (Element.prototype as Partial<Element>).scrollIntoView
    })
    renderInAppBar(<Foods foods={fakeFoods()} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Add food' }))
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    const name = screen.getByLabelText('Name')
    await waitFor(() => expect(name).toHaveFocus())
    expect(scrolled).toHaveBeenCalledOnce()
    expect(scrolled.mock.contexts[0]).toBe(name)
  })

  it('blocks saving an ml per Serving that is not above zero', async () => {
    const foods = fakeFoods()
    const add = vi.spyOn(foods, 'add')
    renderInAppBar(<Foods foods={foods} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Add food' }))
    fill('Name', 'Cola')
    fillNutrition('139', '0', '35', '0')
    fill('ml per serving (optional)', '0')
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByLabelText('ml per serving (optional)')).toBeInvalid()
    expect(add).not.toHaveBeenCalled()
  })

  it.each(['0', '-5'])('blocks saving a grams per Serving of %s', async (grams) => {
    const foods = fakeFoods()
    const add = vi.spyOn(foods, 'add')
    renderInAppBar(<Foods foods={foods} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Add food' }))
    fill('Name', 'Rice')
    fillNutrition('260', '5', '57', '0')
    fill('grams per serving (optional)', grams)
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByLabelText('grams per serving (optional)')).toBeInvalid()
    expect(screen.getByLabelText('grams per serving (optional)')).toHaveAccessibleDescription('Enter a number above zero, or leave empty.')
    expect(add).not.toHaveBeenCalled()
  })

  it('leaves out an empty place and serving label', async () => {
    const foods = fakeFoods()
    renderInAppBar(<Foods foods={foods} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Add food' }))
    fill('Name', 'Apple')
    fillNutrition('95', '0', '25', '0')
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await screen.findByRole('listitem')
    const [food] = await listed(foods)
    expect(food).not.toHaveProperty('place')
    expect(food).not.toHaveProperty('servingLabel')
    expect(food?.estimated).toBe(false)
  })

  it.each([
    ['a missing name', () => fill('Name', ' '), 'Name'],
    ['a missing Nutrition value', () => fill('Fat (g)', ''), 'Fat (g)'],
    ['a negative Nutrition value', () => fill('Protein (g)', '-1'), 'Protein (g)'],
  ])('blocks saving with %s, with a message on that field', async (_name, spoil, label) => {
    const foods = fakeFoods()
    const add = vi.spyOn(foods, 'add')
    renderInAppBar(<Foods foods={foods} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Add food' }))
    fill('Name', 'Apple')
    fillNutrition('95', '0', '25', '0')
    spoil()
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByLabelText(label)).toBeInvalid()
    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(add).not.toHaveBeenCalled()
  })

  it('keeps the form and says so when saving fails', async () => {
    const foods = fakeFoods()
    vi.spyOn(foods, 'add').mockRejectedValue(new Error('offline'))
    renderInAppBar(<Foods foods={foods} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Add food' }))
    fill('Name', 'Apple')
    fillNutrition('95', '0', '25', '0')
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('offline'))
    expect(screen.getByLabelText('Name')).toHaveValue('Apple')
  })
})

describe('FoodsScreen Estimated control', () => {
  it('is the kit Checkbox', async () => {
    renderInAppBar(<Foods foods={fakeFoods()} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Add food' }))
    expectKitCheckbox(screen.getByLabelText('Estimated'))
  })
})

describe('FoodsScreen edit', () => {
  async function opened() {
    const foods = fakeFoods()
    await foods.add(schnitzel)
    renderInAppBar(<Foods foods={foods} />)
    fireEvent.click(await screen.findByRole('button', { name: /Canteen schnitzel/ }))
    return foods
  }

  it('puts a Per serving subheading directly above the four nutrition fields', async () => {
    await opened()
    expectPerServingSubheading()
  })

  it('opens the same form prefilled with the Food', async () => {
    await opened()
    expect(screen.getByLabelText('Name')).toHaveValue('Canteen schnitzel')
    expect(screen.getByLabelText('Place (optional)')).toHaveValue('Work canteen')
    expect(screen.getByLabelText('Serving label (optional)')).toHaveValue('1 plate')
    expect(screen.getByLabelText('Calories (kcal)')).toHaveValue(620)
    expect(screen.getByLabelText('Protein (g)')).toHaveValue(34)
    expect(screen.getByLabelText('Carbs (g)')).toHaveValue(41)
    expect(screen.getByLabelText('Fat (g)')).toHaveValue(33)
    expect(screen.getByLabelText('Estimated')).toBeChecked()
  })

  it('saves the changes to that Food and returns to the list', async () => {
    const foods = await opened()
    fill('Name', 'School schnitzel')
    fill('Calories (kcal)', '580')
    fireEvent.click(screen.getByLabelText('Estimated'))
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    const row = await screen.findByRole('listitem')
    expect(row).toHaveTextContent('School schnitzel')
    expect(row).toHaveTextContent('580 kcal')
    expect(row).not.toHaveTextContent('Estimated')
    expect(await listed(foods)).toHaveLength(1)
  })

  it('shows, changes and clears the ml per Serving of a Drink', async () => {
    const foods = fakeFoods()
    await foods.add({ ...apple, name: 'Cola', mlPerServing: nutrition.milliliters(330) })
    renderInAppBar(<Foods foods={foods} />)
    fireEvent.click(await screen.findByRole('button', { name: /Cola/ }))
    expect(screen.getByLabelText('ml per serving (optional)')).toHaveValue(330)
    fill('ml per serving (optional)', '500')
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await screen.findByRole('listitem')
    expect((await listed(foods))[0]?.mlPerServing).toBe(500)
    fireEvent.click(screen.getByRole('button', { name: /Cola/ }))
    fill('ml per serving (optional)', '')
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await screen.findByRole('listitem')
    expect((await listed(foods))[0]?.mlPerServing).toBeUndefined()
  })

  it('shows, changes and clears the grams per Serving', async () => {
    const foods = fakeFoods()
    await foods.add({ ...apple, name: 'Rice', gramsPerServing: nutrition.positiveGrams(200) })
    renderInAppBar(<Foods foods={foods} />)
    fireEvent.click(await screen.findByRole('button', { name: /Rice/ }))
    expect(screen.getByLabelText('grams per serving (optional)')).toHaveValue(200)
    fill('grams per serving (optional)', '250')
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await screen.findByRole('listitem')
    expect((await listed(foods))[0]?.gramsPerServing).toBe(250)
    fireEvent.click(screen.getByRole('button', { name: /Rice/ }))
    fill('grams per serving (optional)', '')
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await screen.findByRole('listitem')
    expect((await listed(foods))[0]?.gramsPerServing).toBeUndefined()
  })

  it('clears the place and serving label when they are emptied', async () => {
    const foods = await opened()
    fill('Place (optional)', '')
    fill('Serving label (optional)', '')
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await screen.findByRole('listitem')
    const [food] = await listed(foods)
    expect(food?.place).toBeUndefined()
    expect(food?.servingLabel).toBeUndefined()
  })

  it('blocks saving invalid input as when adding', async () => {
    const foods = await opened()
    const edit = vi.spyOn(foods, 'edit')
    fill('Name', '')
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByLabelText('Name')).toBeInvalid()
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a name.')
    expect(edit).not.toHaveBeenCalled()
  })
})

describe('FoodsScreen delete', () => {
  beforeEach(resetSnackbar)

  async function opened() {
    const foods = fakeFoods()
    await foods.add(schnitzel)
    await foods.add(apple)
    renderInAppBar(<Foods foods={foods} />)
    render(<SnackbarHost />)
    fireEvent.click(await screen.findByRole('button', { name: /Canteen schnitzel/ }))
    return foods
  }

  it('places Delete by the shared rule that keeps it more than 16px from Save, at the end edge on wide windows', async () => {
    await opened()
    const wrapper = screen.getByRole('button', { name: 'Delete' }).parentElement
    expect(wrapper).toHaveClass('destructive-action')
    expect(wrapper?.parentElement).toHaveClass('food-form')
    expect(matchesWideRule(wrapper as Element)).toBe(true)
    expect(cssRule('.destructive-action')).toMatch(/margin-block-start:\s*(?:1[7-9]|[2-9]\d|\d{3,})px/)
  })

  it('offers no delete when adding', async () => {
    renderInAppBar(<Foods foods={fakeFoods()} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Add food' }))
    expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull()
  })

  it('soft deletes the Food at once, with no confirm, and returns to the list without it', async () => {
    const foods = await opened()
    const confirm = vi.spyOn(window, 'confirm')
    const softDelete = vi.spyOn(foods, 'softDelete')
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(1))
    expect(screen.getByRole('listitem')).toHaveTextContent('Apple')
    expect(softDelete).toHaveBeenCalledOnce()
    expect(confirm).not.toHaveBeenCalled()
    expect(noDialogOpen()).toBe(true)
  })

  it('offers Undo in a snackbar, which brings the Food back', async () => {
    await opened()
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText('Deleted Canteen schnitzel')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(2))
    expect(screen.getByText('Canteen schnitzel')).toBeInTheDocument()
  })

  it('reports a failed Undo on the snackbar', async () => {
    const foods = await opened()
    vi.spyOn(foods, 'restore').mockRejectedValue(new Error('offline'))
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Undo' }))
    expect(await screen.findByText('offline')).toBeInTheDocument()
  })

  it('ignores a second Delete while the first is in flight, and disables Save', async () => {
    const foods = await opened()
    let release: () => void = () => {}
    const softDelete = vi.spyOn(foods, 'softDelete').mockReturnValue(new Promise<void>((resolve) => (release = resolve)))
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
    expect(softDelete).toHaveBeenCalledOnce()
    expect(screen.getByRole('button', { name: 'Delete' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
    release()
  })

  it('keeps the form and says so when deleting fails', async () => {
    const foods = await opened()
    vi.spyOn(foods, 'softDelete').mockRejectedValue(new Error('offline'))
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('offline'))
  })
})

describe('FoodsScreen back arrow', () => {
  it('has no Back in the list, and one in the form', async () => {
    const foods = fakeFoods()
    await foods.add(schnitzel)
    renderInAppBar(<Foods foods={foods} />)
    await screen.findByRole('listitem')
    expectNoBack()
    fireEvent.click(screen.getByRole('button', { name: 'Add food' }))
    expectOneBackInAppBar()
  })

  it('has one Back in the Edit food form', async () => {
    const foods = fakeFoods()
    await foods.add(schnitzel)
    renderInAppBar(<Foods foods={foods} />)
    fireEvent.click(await screen.findByRole('button', { name: /Canteen schnitzel/ }))
    await screen.findByLabelText('Place (optional)')
    expectOneBackInAppBar()
  })

  it('has no Back when the list fails to load', async () => {
    const foods: FoodsPort = {
      ...fakeFoods(),
      watch(_listener, onError) {
        onError?.(new Error('boom'))
        return () => {}
      },
    }
    renderInAppBar(<Foods foods={foods} />)
    await screen.findByRole('alert')
    expectNoBack()
  })

  it('has no Back while the list loads', () => {
    renderInAppBar(<Foods foods={{ ...fakeFoods(), watch: () => () => {} }} />)
    expectNoBack()
  })

  it('has one Back on the Food form while the list loads', () => {
    renderInAppBar(<FoodsScreen foods={{ ...fakeFoods(), watch: () => () => {} }} form="new" onOpenForm={() => {}} onCloseForm={() => {}} />)
    expectOneBackInAppBar()
  })

  it('has one Back on the Food form when the list fails to load', async () => {
    const foods: FoodsPort = {
      ...fakeFoods(),
      watch(_listener, onError) {
        onError?.(new Error('boom'))
        return () => {}
      },
    }
    renderInAppBar(<FoodsScreen foods={foods} form="new" onOpenForm={() => {}} onCloseForm={() => {}} />)
    await screen.findByRole('alert')
    expectOneBackInAppBar()
  })

  it('has one Back when the Food is no longer there', async () => {
    renderInAppBar(<FoodsScreen foods={fakeFoods()} form={'gone' as nutrition.FoodId} onOpenForm={() => {}} onCloseForm={() => {}} />)
    await screen.findByText('That food is no longer there.')
    expectOneBackInAppBar()
  })
})

describe('FoodsScreen leaving the form', () => {
  async function opened() {
    const foods = fakeFoods()
    await foods.add(schnitzel)
    renderInAppBar(<Foods foods={foods} />)
    fireEvent.click(await screen.findByRole('button', { name: /Canteen schnitzel/ }))
  }

  it('goes back to the list without asking when nothing changed', async () => {
    const confirm = vi.spyOn(window, 'confirm')
    await opened()
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    expect(confirm).not.toHaveBeenCalled()
    expect(noDialogOpen()).toBe(true)
    expect(await screen.findByRole('listitem')).toBeInTheDocument()
  })

  it("asks 'Discard changes?' before leaving with unsaved changes, and keeps the edits on Keep editing", async () => {
    const confirm = vi.spyOn(window, 'confirm')
    await opened()
    fill('Place (optional)', 'Home')
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    const dialog = discardDialog()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Keep editing' }))
    expect(noDialogOpen()).toBe(true)
    expect(screen.getByLabelText('Place (optional)')).toHaveValue('Home')
    expect(confirm).not.toHaveBeenCalled()
  })

  it('discards the changes when the Member chooses Discard', async () => {
    await opened()
    fill('Place (optional)', 'Home')
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    chooseInDiscardDialog('Discard')
    expect(await screen.findByRole('listitem')).toHaveTextContent('Work canteen')
    expectNotOnDialogEntry(history.state)
  })

  it('counts a half-filled new Food as unsaved', async () => {
    renderInAppBar(<Foods foods={fakeFoods()} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Add food' }))
    fill('Name', 'Apple')
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    expect(discardDialog()).toBeInTheDocument()
  })

  it('counts unparseable text in a number field as unsaved, and blocks saving it', async () => {
    const foods = fakeFoods()
    const add = vi.spyOn(foods, 'add')
    renderInAppBar(<Foods foods={foods} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Add food' }))
    const field = screen.getByLabelText('Protein (g)')
    Object.defineProperty(field, 'validity', { value: { badInput: true }, configurable: true })
    fill('Protein (g)', '')
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    expect(discardDialog()).toBeInTheDocument()
    chooseInDiscardDialog('Keep editing')
    fill('Name', 'Apple')
    fill('Calories (kcal)', '95')
    fill('Carbs (g)', '25')
    fill('Fat (g)', '0')
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(field).toBeInvalid()
    expect(add).not.toHaveBeenCalled()
  })

  it('raises the browser warning on unload only while there are unsaved changes', async () => {
    await opened()
    expect(closingTheTabIsWarned()).toBe(false)
    fill('Place (optional)', 'Home')
    await waitFor(() => expect(closingTheTabIsWarned()).toBe(true))
  })
})

describe('FoodsScreen Item link', () => {
  async function withItems() {
    const foods = fakeFoods()
    const rice = foods.addItem('Rice')
    foods.addItem('Beans')
    const schnitzelId = await foods.add(schnitzel)
    return { foods, rice, schnitzelId }
  }
  const optionNames = () => within(screen.getByLabelText('Catalogue item')).getAllByRole('option').map((option) => option.textContent)

  it('hides the field when there is no Item to link, rather than showing a dead control', async () => {
    const foods = fakeFoods()
    renderInAppBar(<Foods foods={foods} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Add food' }))
    expect(screen.queryByLabelText('Catalogue item')).not.toBeInTheDocument()
  })

  it('explains the field', async () => {
    const { foods } = await withItems()
    renderInAppBar(<Foods foods={foods} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Add food' }))
    expect(screen.getByLabelText('Catalogue item')).toHaveAccessibleDescription('Link this food to an item in your Catalogue.')
  })

  it('offers the live Items no other Food has, and none', async () => {
    const { foods, rice } = await withItems()
    await foods.add({ ...apple, itemId: rice })
    renderInAppBar(<Foods foods={foods} />)
    fireEvent.click(await screen.findByRole('button', { name: /Canteen schnitzel/ }))
    expect(optionNames()).toEqual(['None', 'Beans'])
  })

  it('offers a Food its own Item', async () => {
    const { foods, rice, schnitzelId } = await withItems()
    await foods.edit(schnitzelId, { itemId: rice })
    renderInAppBar(<Foods foods={foods} />)
    fireEvent.click(await screen.findByRole('button', { name: /Canteen schnitzel/ }))
    expect(optionNames()).toEqual(['None', 'Beans', 'Rice'])
    expect(screen.getByLabelText('Catalogue item')).toHaveValue(rice)
  })

  it('offers a linked Item that is unavailable, even with no other Item to link', async () => {
    const foods = fakeFoods()
    await foods.add({ ...schnitzel, itemId: core.itemId('gone') })
    renderInAppBar(<Foods foods={foods} />)
    fireEvent.click(await screen.findByRole('button', { name: /Canteen schnitzel/ }))
    expect(optionNames()).toEqual(['None', 'Unavailable item'])
    expect(screen.getByLabelText('Catalogue item')).toHaveValue('gone')
  })

  it('keeps a picked Item that stops being offered in view, so it can be cleared', async () => {
    const foods = fakeFoods()
    const rice = foods.addItem('Rice')
    renderInAppBar(<Foods foods={foods} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Add food' }))
    fireEvent.change(screen.getByLabelText('Catalogue item'), { target: { value: rice } })
    // Another device links the Item to a Food of its own.
    await act(async () => void (await foods.add({ ...apple, itemId: rice })))
    expect(optionNames()).toEqual(['None', 'Unavailable item'])
    expect(screen.getByLabelText('Catalogue item')).toHaveValue(rice)
    fireEvent.change(screen.getByLabelText('Catalogue item'), { target: { value: '' } })
    expect(screen.queryByLabelText('Catalogue item')).not.toBeInTheDocument()
  })

  it('links the Food on save, and the list shows the Item', async () => {
    const { foods, rice, schnitzelId } = await withItems()
    renderInAppBar(<Foods foods={foods} />)
    fireEvent.click(await screen.findByRole('button', { name: /Canteen schnitzel/ }))
    fireEvent.change(screen.getByLabelText('Catalogue item'), { target: { value: rice } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByRole('listitem')).toHaveTextContent('Work canteen · 620 kcal · 34 g protein · Rice')
    expect((await listed(foods))[0]).toMatchObject({ id: schnitzelId, itemId: rice })
  })

  it('links a new Food', async () => {
    const { foods, rice } = await withItems()
    renderInAppBar(<Foods foods={foods} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Add food' }))
    fill('Name', 'Rice bowl')
    for (const label of ['Calories (kcal)', 'Protein (g)', 'Carbs (g)', 'Fat (g)']) fill(label, '1')
    fireEvent.change(screen.getByLabelText('Catalogue item'), { target: { value: rice } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await screen.findAllByRole('listitem')
    expect((await listed(foods)).find((food) => food.name === 'Rice bowl')?.itemId).toBe(rice)
  })

  it('clears the link when None is chosen', async () => {
    const { foods, rice, schnitzelId } = await withItems()
    await foods.edit(schnitzelId, { itemId: rice })
    renderInAppBar(<Foods foods={foods} />)
    fireEvent.click(await screen.findByRole('button', { name: /Canteen schnitzel/ }))
    fireEvent.change(screen.getByLabelText('Catalogue item'), { target: { value: '' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByRole('listitem')).not.toHaveTextContent('Rice')
    expect((await listed(foods))[0]?.itemId).toBeUndefined()
  })

  it('counts a changed Item as unsaved', async () => {
    const { foods, rice } = await withItems()
    renderInAppBar(<Foods foods={foods} />)
    fireEvent.click(await screen.findByRole('button', { name: /Canteen schnitzel/ }))
    fireEvent.change(screen.getByLabelText('Catalogue item'), { target: { value: rice } })
    fireEvent.click(screen.getByRole('button', { name: /back/i }))
    expect(discardDialog()).toBeInTheDocument()
  })
})

const BARCODE = core.barcode('7290000000001')

/** The Foods screen with a Protein drink Item holding `barcodes`, the new-Food form open. */
async function openNewForm(lookUpProduct: ProductLookup | undefined, barcodes: readonly core.Barcode[] = [BARCODE]) {
  const foods = fakeFoods()
  const item = foods.addItem('Protein drink', barcodes)
  renderInAppBar(<Foods foods={foods} lookUpProduct={lookUpProduct} />)
  fireEvent.click(await screen.findByRole('button', { name: 'Add food' }))
  return { foods, item }
}

describe('FoodsScreen new Food prefilled from a barcode', () => {
  const known: ProductLookup = async () => ({
    name: 'Yotvata PRO',
    servingLabel: '250 ml',
    perServing: { kcal: '120', proteinG: '25', carbsG: '3', fatG: '1.5' },
  })

  it("fills the name, serving label and Nutrition from the picked Item's first barcode, marked Estimated", async () => {
    const lookUp = vi.fn(known)
    const { item } = await openNewForm(lookUp, [BARCODE, core.barcode('7290000000002')])
    fireEvent.change(screen.getByLabelText('Catalogue item'), { target: { value: item } })
    await waitFor(() => expect(screen.getByLabelText('Name')).toHaveValue('Yotvata PRO'))
    expect(lookUp).toHaveBeenCalledTimes(1)
    expect(lookUp).toHaveBeenCalledWith(BARCODE)
    expect(screen.getByLabelText('Serving label (optional)')).toHaveValue('250 ml')
    expect(screen.getByLabelText('Calories (kcal)')).toHaveValue(120)
    expect(screen.getByLabelText('Protein (g)')).toHaveValue(25)
    expect(screen.getByLabelText('Carbs (g)')).toHaveValue(3)
    expect(screen.getByLabelText('Fat (g)')).toHaveValue(1.5)
    expect(screen.getByLabelText('Estimated')).toBeChecked()
    expect(screen.getByText(/Prefilled from Open Food Facts/)).toBeInTheDocument()
  })

  it('keeps what the Member typed while the lookup was still out', async () => {
    let answer: (found: Awaited<ReturnType<ProductLookup>>) => void = () => {}
    const { item } = await openNewForm(() => new Promise((resolve) => (answer = resolve)))
    fireEvent.change(screen.getByLabelText('Catalogue item'), { target: { value: item } })
    fill('Name', 'My shake')
    fill('Calories (kcal)', '99')
    answer({ name: 'Yotvata PRO', perServing: { kcal: '120', proteinG: '25', carbsG: '3', fatG: '1.5' } })
    await waitFor(() => expect(screen.getByLabelText('Protein (g)')).toHaveValue(25))
    expect(screen.getByLabelText('Name')).toHaveValue('My shake')
    expect(screen.getByLabelText('Calories (kcal)')).toHaveValue(99)
  })

  it('leaves the serving label at the package quantity, still Estimated, when the lookup gives a per-package result', async () => {
    const { item } = await openNewForm(async () => ({ name: 'Tahini', servingLabel: '454 g', perServing: { kcal: '2700', proteinG: '80', carbsG: '90', fatG: '240' } }))
    fireEvent.change(screen.getByLabelText('Catalogue item'), { target: { value: item } })
    await waitFor(() => expect(screen.getByLabelText('Serving label (optional)')).toHaveValue('454 g'))
    expect(screen.getByLabelText('Calories (kcal)')).toHaveValue(2700)
    expect(screen.getByLabelText('Estimated')).toBeChecked()
  })

  describe('when a second Item is picked', () => {
    const other = core.barcode('7290000000002')
    const products: Record<string, Awaited<ReturnType<ProductLookup>>> = {
      [BARCODE]: { name: 'Yotvata PRO', servingLabel: '250 ml', perServing: { kcal: '120', proteinG: '25', carbsG: '3', fatG: '1.5' } },
      [other]: { name: 'Tnuva milk', perServing: { kcal: '60', proteinG: '3', carbsG: '5', fatG: '3' } },
    }
    const lookUp: ProductLookup = async (barcode) => products[barcode]

    async function pickFirst() {
      const foods = fakeFoods()
      const first = foods.addItem('Protein drink', [BARCODE])
      const second = foods.addItem('Milk', [other])
      renderInAppBar(<Foods foods={foods} lookUpProduct={lookUp} />)
      fireEvent.click(await screen.findByRole('button', { name: 'Add food' }))
      fireEvent.change(screen.getByLabelText('Catalogue item'), { target: { value: first } })
      await waitFor(() => expect(screen.getByLabelText('Name')).toHaveValue('Yotvata PRO'))
      return { first, second }
    }

    it('replaces what the first lookup filled with the second Item\'s product', async () => {
      const { second } = await pickFirst()
      fireEvent.change(screen.getByLabelText('Catalogue item'), { target: { value: second } })
      await waitFor(() => expect(screen.getByLabelText('Name')).toHaveValue('Tnuva milk'))
      expect(screen.getByLabelText('Serving label (optional)')).toHaveValue('')
      expect(screen.getByLabelText('Calories (kcal)')).toHaveValue(60)
      expect(screen.getByLabelText('Estimated')).toBeChecked()
    })

    it('keeps what the Member changed after the first lookup', async () => {
      const { second } = await pickFirst()
      fill('Name', 'My shake')
      fireEvent.change(screen.getByLabelText('Catalogue item'), { target: { value: second } })
      await waitFor(() => expect(screen.getByLabelText('Calories (kcal)')).toHaveValue(60))
      expect(screen.getByLabelText('Name')).toHaveValue('My shake')
    })

    it('takes back what the lookup filled, and its note, when None is picked', async () => {
      await pickFirst()
      fireEvent.change(screen.getByLabelText('Catalogue item'), { target: { value: '' } })
      await waitFor(() => expect(screen.getByLabelText('Name')).toHaveValue(''))
      expect(screen.getByLabelText('Calories (kcal)')).toHaveValue(null)
      expect(screen.getByLabelText('Estimated')).not.toBeChecked()
      expect(screen.queryByText(/Prefilled from Open Food Facts/)).toBeNull()
    })
  })

  it('does not look anything up for an Item without a barcode', async () => {
    const lookUp = vi.fn(known)
    const { item } = await openNewForm(lookUp, [])
    fireEvent.change(screen.getByLabelText('Catalogue item'), { target: { value: item } })
    expect(lookUp).not.toHaveBeenCalled()
    expect(screen.queryByText(/Open Food Facts/)).toBeNull()
  })
})

describe('FoodsScreen new Food when the barcode lookup finds nothing', () => {
  async function pickItem(lookUpProduct: ProductLookup) {
    const { item } = await openNewForm(lookUpProduct)
    fireEvent.change(screen.getByLabelText('Catalogue item'), { target: { value: item } })
  }

  it('leaves the fields empty with a note when the barcode is not known', async () => {
    await pickItem(async () => undefined)
    expect(await screen.findByText('Open Food Facts does not know this barcode.')).toBeInTheDocument()
    expect(screen.getByLabelText('Name')).toHaveValue('')
    expect(screen.getByLabelText('Calories (kcal)')).toHaveValue(null)
    expect(screen.getByLabelText('Estimated')).not.toBeChecked()
  })

  it('leaves the fields empty with a note when the lookup fails', async () => {
    await pickItem(async () => Promise.reject(new TypeError('offline')))
    expect(await screen.findByText('Could not reach Open Food Facts.')).toBeInTheDocument()
    expect(screen.getByLabelText('Calories (kcal)')).toHaveValue(null)
    expect(screen.getByLabelText('Estimated')).not.toBeChecked()
  })
})

describe('FoodsScreen editing a Food with an Item picked', () => {
  it('does not look up or overwrite the Food when an Item with a barcode is picked', async () => {
    const lookUp = vi.fn<ProductLookup>(async () => ({ name: 'Yotvata PRO', perServing: { kcal: '120', proteinG: '25', carbsG: '3', fatG: '1.5' } }))
    const foods = fakeFoods()
    const item = foods.addItem('Protein drink', [core.barcode('7290000000001')])
    await foods.add(schnitzel)
    renderInAppBar(<Foods foods={foods} lookUpProduct={lookUp} />)
    fireEvent.click(await screen.findByRole('button', { name: /Canteen schnitzel/ }))
    fireEvent.change(screen.getByLabelText('Catalogue item'), { target: { value: item } })
    await act(async () => {})
    expect(lookUp).not.toHaveBeenCalled()
    expect(screen.getByLabelText('Name')).toHaveValue('Canteen schnitzel')
    expect(screen.getByLabelText('Calories (kcal)')).toHaveValue(620)
    expect(screen.queryByText(/Open Food Facts/)).toBeNull()
  })
})

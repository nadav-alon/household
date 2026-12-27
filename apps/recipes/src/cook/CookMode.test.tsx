import { fireEvent, render, screen, waitFor, within } from '@testing-library/preact'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { recipes, type core } from 'data-platform'
import type { ItemsById } from '../recipes/makeability.ts'
import { ConnectivityProvider } from '../connectivity/connectivity.tsx'
import { SnackbarHost } from 'household-ui/ui/Snackbar.tsx'
import { resetSnackbar } from 'household-ui/testing/snackbar.ts'
import { CookMode } from './CookMode.tsx'

const rid = recipes.recipeId('r1')
const items: ItemsById = new Map([['eggs' as core.ItemId, { name: 'eggs', state: 'out' }]])

function recipe(fields: Partial<recipes.Recipe> = {}): recipes.Recipe {
  return {
    title: 'Pancakes',
    ingredients: [{ name: 'Flour', quantity: 200, unit: 'g' }, { name: 'Eggs', itemId: 'eggs' as core.ItemId }],
    prepSteps: ['Sift the flour'],
    steps: ['Whisk', 'Fry'],
    ...fields,
  }
}

const onSetWanted = vi.fn(async (_wanted: boolean) => {})

function cook(r = recipe()) {
  return render(<CookMode recipeId={rid} recipe={r} items={items} backHref="#/" onSetWanted={onSetWanted} />)
}

beforeEach(() => {
  localStorage.clear()
  resetSnackbar()
  onSetWanted.mockClear()
})

const stepper = () => screen.getByRole('group', { name: 'Stage' })

describe('CookMode stages', () => {
  it('opens on Gather, listing the Ingredients with their Catalogue flags and no actions', () => {
    cook()
    expect(within(stepper()).getByRole('button', { name: 'Gather', pressed: true })).toBeInTheDocument()
    expect(screen.getByText('Flour')).toBeInTheDocument()
    expect(screen.getByText('200 g')).toBeInTheDocument()
    expect(screen.getByText('Out')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /mark .* as|add to catalogue/i })).toBeNull()
  })

  it('walks Gather, Prep and Cook with Next, and Next is gone on the last stage', () => {
    cook()
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(screen.getByText('Sift the flour')).toBeInTheDocument()
    expect(within(stepper()).getByRole('button', { name: 'Prep', pressed: true })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(screen.getByText('Whisk')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Next' })).toBeNull()
  })

  it('opens any stage from the stepper', () => {
    cook()
    fireEvent.click(within(stepper()).getByRole('button', { name: 'Cook' }))
    expect(screen.getByText('Fry')).toBeInTheDocument()
    fireEvent.click(within(stepper()).getByRole('button', { name: 'Gather' }))
    expect(screen.getByText('Flour')).toBeInTheDocument()
  })

  it('skips a stage with nothing in it', () => {
    cook(recipe({ prepSteps: [] }))
    expect(within(stepper()).queryByRole('button', { name: 'Prep' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(screen.getByText('Whisk')).toBeInTheDocument()
  })
})

describe('CookMode Start over and Done', () => {
  const tickSomething = () => {
    fireEvent.click(screen.getByRole('checkbox', { name: /Flour/ }))
    fireEvent.click(within(stepper()).getByRole('button', { name: 'Cook' }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Whisk' }))
  }

  it('Start over clears the ticks and goes back to Gather', () => {
    cook()
    tickSomething()
    fireEvent.click(screen.getByRole('button', { name: 'Start over' }))
    expect(within(stepper()).getByRole('button', { name: 'Gather', pressed: true })).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: /Flour/ })).not.toBeChecked()
    expect(localStorage.length).toBe(0)
  })

  it('offers Undo after Start over, which puts the ticks and stage back', () => {
    render(
      <>
        <SnackbarHost />
        <CookMode recipeId={rid} recipe={recipe()} items={items} backHref="#/" onSetWanted={onSetWanted} />
      </>,
    )
    tickSomething()
    fireEvent.click(screen.getByRole('button', { name: 'Start over' }))
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    expect(within(stepper()).getByRole('button', { name: 'Cook', pressed: true })).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Whisk' })).toBeChecked()
    fireEvent.click(within(stepper()).getByRole('button', { name: 'Gather' }))
    expect(screen.getByRole('checkbox', { name: /Flour/ })).toBeChecked()
    expect(localStorage.length).toBe(1)
  })

  it('Undo restores a cook mode that was left and opened again since Start over', () => {
    render(<SnackbarHost />)
    const first = cook()
    tickSomething()
    fireEvent.click(screen.getByRole('button', { name: 'Start over' }))
    first.unmount()
    cook()
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    expect(within(stepper()).getByRole('button', { name: 'Cook', pressed: true })).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Whisk' })).toBeChecked()
  })

  it('Undo after leaving cook mode keeps the ticks for the next visit', () => {
    render(<SnackbarHost />)
    const first = cook()
    tickSomething()
    fireEvent.click(screen.getByRole('button', { name: 'Start over' }))
    first.unmount()
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    cook()
    expect(screen.getByRole('checkbox', { name: /Flour/ })).toBeChecked()
  })

  it('Undo after Done brings nothing back', () => {
    render(<SnackbarHost />)
    cook()
    tickSomething()
    fireEvent.click(screen.getByRole('button', { name: 'Start over' }))
    fireEvent.click(within(stepper()).getByRole('button', { name: 'Cook' }))
    fireEvent.click(screen.getByRole('button', { name: 'Done' }))
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    expect(screen.getByRole('checkbox', { name: 'Whisk' })).not.toBeChecked()
    expect(localStorage.length).toBe(0)
  })

  it('Undo brings nothing back once the Recipe has been edited', () => {
    render(<SnackbarHost />)
    const view = cook()
    tickSomething()
    fireEvent.click(screen.getByRole('button', { name: 'Start over' }))
    const edited = recipe({ steps: ['Whisk well', 'Fry'] })
    view.rerender(<CookMode recipeId={rid} recipe={edited} items={items} backHref="#/" onSetWanted={onSetWanted} />)
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    expect(screen.queryByRole('button', { name: 'Start over' })).toBeNull()
    expect(localStorage.length).toBe(0)
  })

  it('Undo off screen leaves alone ticks made since the Recipe was edited', () => {
    render(<SnackbarHost />)
    const first = cook()
    tickSomething()
    fireEvent.click(screen.getByRole('button', { name: 'Start over' }))
    first.unmount()
    const edited = recipe({ steps: ['Whisk well', 'Fry'] })
    const second = cook(edited)
    fireEvent.click(screen.getByRole('checkbox', { name: /Eggs/ }))
    second.unmount()
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    cook(edited)
    expect(screen.getByRole('checkbox', { name: /Eggs/ })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: /Flour/ })).not.toBeChecked()
  })

  it('Undo keeps what was ticked after Start over', () => {
    render(<SnackbarHost />)
    cook()
    tickSomething()
    fireEvent.click(screen.getByRole('button', { name: 'Start over' }))
    fireEvent.click(screen.getByRole('checkbox', { name: /Eggs/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    fireEvent.click(within(stepper()).getByRole('button', { name: 'Gather' }))
    expect(screen.getByRole('checkbox', { name: /Eggs/ })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: /Flour/ })).toBeChecked()
  })

  it('Undo off screen keeps what was ticked after Start over', () => {
    render(<SnackbarHost />)
    const first = cook()
    tickSomething()
    fireEvent.click(screen.getByRole('button', { name: 'Start over' }))
    fireEvent.click(screen.getByRole('checkbox', { name: /Eggs/ }))
    first.unmount()
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    cook()
    fireEvent.click(within(stepper()).getByRole('button', { name: 'Gather' }))
    expect(screen.getByRole('checkbox', { name: /Eggs/ })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: /Flour/ })).toBeChecked()
  })

  it('hides Start over while nothing is ticked', () => {
    cook()
    expect(screen.queryByRole('button', { name: 'Start over' })).toBeNull()
    fireEvent.click(screen.getByRole('checkbox', { name: /Flour/ }))
    expect(screen.getByRole('button', { name: 'Start over' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('checkbox', { name: /Flour/ }))
    expect(screen.queryByRole('button', { name: 'Start over' })).toBeNull()
  })

  // screens.css sizes these buttons by this selector, and screens.test.ts reads only the stylesheet.
  it('renders Next and Done as filled buttons directly under .cook-mode', () => {
    cook()
    expect(screen.getByRole('button', { name: 'Next' }).matches('.cook-mode > .ui-button--filled')).toBe(true)
    fireEvent.click(within(stepper()).getByRole('button', { name: 'Cook' }))
    expect(screen.getByRole('button', { name: 'Done' }).matches('.cook-mode > .ui-button--filled')).toBe(true)
  })

  it('offers Done at the bottom of the Cook stage only, and Done clears the ticks and returns to the Recipe', () => {
    cook()
    expect(screen.queryByRole('button', { name: 'Done' })).toBeNull()
    tickSomething()
    expect(screen.getByRole('button', { name: 'Done' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Done' }))
    expect(localStorage.length).toBe(0)
    expect(location.hash).toBe('#/')
  })

  it('Done on a Wanted Recipe un-Wants it', async () => {
    cook(recipe({ wanted: true }))
    fireEvent.click(within(stepper()).getByRole('button', { name: 'Cook' }))
    fireEvent.click(screen.getByRole('button', { name: 'Done' }))
    expect(onSetWanted).toHaveBeenCalledWith(false)
    await waitFor(() => expect(location.hash).toBe('#/'))
  })

  it('Done keeps the ticks, stays and says so when the un-Want write fails', async () => {
    onSetWanted.mockRejectedValueOnce(new Error('offline'))
    cook(recipe({ wanted: true }))
    fireEvent.click(screen.getByRole('checkbox', { name: /Flour/ }))
    fireEvent.click(within(stepper()).getByRole('button', { name: 'Cook' }))
    location.hash = '#/cook'
    fireEvent.click(screen.getByRole('button', { name: 'Done' }))
    expect(await screen.findByText('offline')).toBeInTheDocument()
    expect(location.hash).toBe('#/cook')
    expect(localStorage.length).toBe(1)
  })

  const offline = { online: () => false, subscribe: () => () => {} }
  const cookOffline = (r: recipes.Recipe) =>
    render(
      <ConnectivityProvider source={offline}>
        <CookMode recipeId={rid} recipe={r} items={items} backHref="#/" onSetWanted={onSetWanted} />
      </ConnectivityProvider>,
    )
  const rerenderOffline = (view: ReturnType<typeof cookOffline>, r: recipes.Recipe) =>
    view.rerender(
      <ConnectivityProvider source={offline}>
        <CookMode recipeId={rid} recipe={r} items={items} backHref="#/" onSetWanted={onSetWanted} />
      </ConnectivityProvider>,
    )

  it('Done finishes once the Recipe shows it is not Wanted, even while the write has not settled (offline)', async () => {
    onSetWanted.mockReturnValueOnce(new Promise<void>(() => {}))
    const view = cookOffline(recipe({ wanted: true }))
    fireEvent.click(screen.getByRole('checkbox', { name: /Flour/ }))
    fireEvent.click(within(stepper()).getByRole('button', { name: 'Cook' }))
    location.hash = '#/cook'
    fireEvent.click(screen.getByRole('button', { name: 'Done' }))
    expect(onSetWanted).toHaveBeenCalledWith(false)
    expect(location.hash).toBe('#/cook')
    rerenderOffline(view, recipe())
    await waitFor(() => expect(location.hash).toBe('#/'))
    expect(localStorage.length).toBe(0)
  })

  it('Done waits for the write online, even once the Recipe shows it is not Wanted', async () => {
    onSetWanted.mockReturnValueOnce(new Promise<void>(() => {}))
    const view = cook(recipe({ wanted: true }))
    fireEvent.click(within(stepper()).getByRole('button', { name: 'Cook' }))
    location.hash = '#/cook'
    fireEvent.click(screen.getByRole('button', { name: 'Done' }))
    view.rerender(<CookMode recipeId={rid} recipe={recipe()} items={items} backHref="#/" onSetWanted={onSetWanted} />)
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(location.hash).toBe('#/cook')
  })

  it('a write refused after an offline Done has finished neither brings Cook mode back nor throws', async () => {
    let refuse: (error: Error) => void = () => {}
    onSetWanted.mockReturnValueOnce(new Promise<void>((_, reject) => (refuse = reject)))
    const view = cookOffline(recipe({ wanted: true }))
    fireEvent.click(within(stepper()).getByRole('button', { name: 'Cook' }))
    location.hash = '#/cook'
    fireEvent.click(screen.getByRole('button', { name: 'Done' }))
    rerenderOffline(view, recipe())
    await waitFor(() => expect(location.hash).toBe('#/'))
    refuse(new Error('refused'))
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(screen.queryByText('refused')).toBeNull()
    expect(location.hash).toBe('#/')
  })

  it('Done on a Recipe that is not Wanted only clears the ticks', () => {
    cook()
    tickSomething()
    fireEvent.click(screen.getByRole('button', { name: 'Done' }))
    expect(onSetWanted).not.toHaveBeenCalled()
    expect(localStorage.length).toBe(0)
  })

  it('offers Done with nothing ticked', () => {
    cook()
    fireEvent.click(within(stepper()).getByRole('button', { name: 'Cook' }))
    expect(screen.getByRole('button', { name: 'Done' })).toBeInTheDocument()
  })
})

describe('CookMode screen wake lock', () => {
  afterEach(() => {
    delete (navigator as { wakeLock?: unknown }).wakeLock
  })

  it('requests the wake lock while open, releases it on close, and shows no note', async () => {
    const release = vi.fn(async () => {})
    const request = vi.fn(async (_type: string) => ({ released: false, release }))
    Object.defineProperty(navigator, 'wakeLock', { value: { request }, configurable: true })
    const { unmount } = cook()
    await waitFor(() => expect(request).toHaveBeenCalledWith('screen'))
    expect(screen.queryByText(/screen may sleep/)).toBeNull()
    unmount()
    expect(release).toHaveBeenCalled()
  })

  it('still works, with a note, where the browser has no wake lock', () => {
    cook()
    expect(screen.getByText('Your screen may sleep while you cook.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Next' })).toBeInTheDocument()
  })
})

describe('CookMode ticks', () => {
  it('ticks Ingredients and steps, and keeps them across closing and reopening', () => {
    const first = cook()
    fireEvent.click(screen.getByRole('checkbox', { name: /Flour/ }))
    expect(screen.getByRole('checkbox', { name: /Flour/ })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: /Eggs/ })).not.toBeChecked()
    fireEvent.click(within(stepper()).getByRole('button', { name: 'Cook' }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Whisk' }))
    first.unmount()
    cook()
    expect(screen.getByRole('checkbox', { name: /Flour/ })).toBeChecked()
    fireEvent.click(within(stepper()).getByRole('button', { name: 'Cook' }))
    expect(screen.getByRole('checkbox', { name: 'Whisk' })).toBeChecked()
    fireEvent.click(screen.getByRole('checkbox', { name: 'Whisk' }))
    expect(screen.getByRole('checkbox', { name: 'Whisk' })).not.toBeChecked()
  })

  it('opens at the first unticked item when ticks were saved', () => {
    const first = cook()
    fireEvent.click(screen.getByRole('checkbox', { name: /Flour/ }))
    fireEvent.click(screen.getByRole('checkbox', { name: /Eggs/ }))
    first.unmount()
    cook()
    expect(within(stepper()).getByRole('button', { name: 'Prep', pressed: true })).toBeInTheDocument()
  })

  it('highlights the first unticked step', () => {
    cook()
    fireEvent.click(within(stepper()).getByRole('button', { name: 'Cook' }))
    const current = () => document.querySelector('[aria-current="step"]')
    expect(current()).toHaveTextContent('Whisk')
    fireEvent.click(screen.getByRole('checkbox', { name: 'Whisk' }))
    expect(current()).toHaveTextContent('Fry')
  })

  it('builds Prep and Cook steps as the same trailing-checkbox rows as Gather', () => {
    cook()
    expect(screen.getByRole('checkbox', { name: /Flour/ }).closest('.ui-list-row__control')).not.toBeNull()
    fireEvent.click(within(stepper()).getByRole('button', { name: 'Prep' }))
    expect(screen.getByRole('checkbox', { name: 'Sift the flour' }).closest('.ui-list-row__control')).not.toBeNull()
    fireEvent.click(within(stepper()).getByRole('button', { name: 'Cook' }))
    const box = screen.getByRole('checkbox', { name: 'Whisk' })
    expect(box.closest('.ui-list-row__control')).not.toBeNull()
    expect(box.closest('li')).toHaveClass('ui-list-row', 'cook-row--current')
  })

  it('scrolls the first unticked step into view', () => {
    const scrolled: string[] = []
    Element.prototype.scrollIntoView = function (this: Element) {
      scrolled.push(this.textContent ?? '')
    }
    cook()
    fireEvent.click(within(stepper()).getByRole('button', { name: 'Cook' }))
    expect(scrolled.at(-1)).toBe('Whisk')
    fireEvent.click(screen.getByRole('checkbox', { name: 'Whisk' }))
    expect(scrolled.at(-1)).toBe('Fry')
    delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView
  })

  it('highlights and scrolls to the first unticked Ingredient in Gather', () => {
    const scrolled: string[] = []
    Element.prototype.scrollIntoView = function (this: Element) {
      scrolled.push(this.textContent ?? '')
    }
    const first = cook()
    fireEvent.click(screen.getByRole('checkbox', { name: /Flour/ }))
    first.unmount()
    scrolled.length = 0
    cook()
    expect(document.querySelector('[aria-current="step"]')).toHaveTextContent('Eggs')
    expect(scrolled.at(-1)).toContain('Eggs')
    delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView
  })

  it('forgets ticks when the Recipe was edited', () => {
    const first = cook()
    fireEvent.click(screen.getByRole('checkbox', { name: /Flour/ }))
    first.unmount()
    cook(recipe({ prepSteps: ['Sift the flour twice'] }))
    expect(screen.getByRole('checkbox', { name: /Flour/ })).not.toBeChecked()
  })

  it.each([
    ['Ingredients', { ingredients: [{ name: 'Rye flour', quantity: 200, unit: 'g' as const }, { name: 'Eggs' }] }],
    ['Prep Steps', { prepSteps: ['Sift the flour twice'] }],
    ['Steps', { steps: ['Whisk', 'Flip'] }],
  ])('shows nothing ticked and keeps no stored ticks when the %s are edited while open', (_, edit) => {
    const view = cook()
    fireEvent.click(screen.getByRole('checkbox', { name: /Flour/i }))
    view.rerender(<CookMode recipeId={rid} recipe={recipe(edit)} items={items} backHref="#/" onSetWanted={onSetWanted} />)
    for (const box of screen.getAllByRole('checkbox')) expect(box).not.toBeChecked()
    expect(localStorage.length).toBe(0)
  })

  it('keeps the ticks when a change while open keeps the words', () => {
    const view = cook()
    fireEvent.click(screen.getByRole('checkbox', { name: /Flour/ }))
    const [, eggs] = recipe().ingredients
    const linked = recipe({ ingredients: [{ name: 'Flour', quantity: 200, unit: 'g', itemId: 'flour' as core.ItemId }, eggs!], wanted: true })
    view.rerender(<CookMode recipeId={rid} recipe={linked} items={items} backHref="#/" onSetWanted={onSetWanted} />)
    expect(screen.getByRole('checkbox', { name: /Flour/i })).toBeChecked()
    expect(localStorage.length).toBe(1)
  })

  it('moves on to the next stage when an edit removes the one on screen, and stays there', () => {
    const view = cook()
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    const show = (r: recipes.Recipe) => view.rerender(<CookMode recipeId={rid} recipe={r} items={items} backHref="#/" onSetWanted={onSetWanted} />)
    show(recipe({ prepSteps: [] }))
    expect(within(stepper()).getByRole('button', { name: 'Cook', pressed: true })).toBeInTheDocument()
    expect(screen.getByText('Whisk')).toBeInTheDocument()
    show(recipe())
    expect(within(stepper()).getByRole('button', { name: 'Cook', pressed: true })).toBeInTheDocument()
  })
})

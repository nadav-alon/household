import { expect, test, type Locator } from '@playwright/test'
import { openSignedIn } from './app.ts'

// Only a browser resolves the cascade between the app's rules and the kit's, so tap targets are measured here.
test.use({ viewport: { width: 412, height: 915 } })

const boxOf = async (locator: Locator) => {
  await expect(locator).toBeVisible()
  return (await locator.boundingBox())!
}

test('the Recipe view and cook mode controls are at least 48px tall', async ({ page }) => {
  await openSignedIn(page, '#/recipes/shakshuka')
  const view = page.getByRole('article')
  for (const control of [
    page.getByRole('button', { name: 'Edit' }),
    view.getByRole('button', { name: 'Cook' }),
    view.getByRole('link', { name: 'Add Feta to Catalogue' }),
  ]) {
    expect((await boxOf(control)).height).toBeGreaterThanOrEqual(48)
  }

  await view.getByRole('button', { name: 'Cook' }).click()
  const stages = page.getByRole('group', { name: 'Stage' })
  expect((await boxOf(stages.getByRole('button', { name: 'Gather' }))).height).toBeGreaterThanOrEqual(48)
  await page.getByRole('checkbox').first().click()
  expect((await boxOf(page.getByRole('button', { name: 'Start over' }))).height).toBeGreaterThanOrEqual(48)
})

/** The gap between the viewport's bottom edge and the advance button's: the bar's own block padding. */
const PINNED_GAP = 8

for (const [recipeLength, height] of [
  ['short', 915],
  ['long', 420],
] as const) {
  test(`Next sits at the bottom of the viewport on a ${recipeLength} recipe, at both ends of the scroll`, async ({ page }) => {
    await page.setViewportSize({ width: 412, height })
    await openSignedIn(page, '#/recipes/tomato-rice/cook')
    const next = page.getByRole('button', { name: 'Next' })

    for (const scrollTo of [0, 100_000]) {
      await page.evaluate((y) => window.scrollTo(0, y), scrollTo)
      const box = await boxOf(next)
      expect(box.height).toBeGreaterThanOrEqual(64)
      expect(Math.round(box.y + box.height)).toBe(height - PINNED_GAP)
    }
  })
}

test('the snackbar stays clear of Next after Start over', async ({ page }) => {
  await openSignedIn(page, '#/recipes/tomato-rice/cook')
  await page.getByRole('checkbox').first().click()
  await page.getByRole('button', { name: 'Start over' }).click()

  const snackbar = await boxOf(page.getByRole('status').filter({ hasText: 'Progress cleared' }))
  const next = await boxOf(page.getByRole('button', { name: 'Next' }))
  expect(snackbar.y + snackbar.height).toBeLessThanOrEqual(next.y)
})

test('a checkbox reached by keyboard is not left behind the advance bar', async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 320 })
  await openSignedIn(page, '#/recipes/tomato-rice/cook')
  await page.getByRole('group', { name: 'Stage' }).getByRole('button', { name: 'Cook' }).click()
  const checkboxes = page.getByRole('checkbox')
  await expect(checkboxes).toHaveCount(3)
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.getByRole('group', { name: 'Stage' }).getByRole('button', { name: 'Cook' }).focus()

  for (const checkbox of await checkboxes.all()) {
    await page.keyboard.press('Tab')
    await expect(checkbox).toBeFocused()
    const box = await boxOf(checkbox)
    const bar = await boxOf(page.locator('.cook-advance'))
    expect(box.y + box.height).toBeLessThanOrEqual(bar.y)
  }
})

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

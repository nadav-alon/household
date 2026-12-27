import { expect, test } from '@playwright/test'
import { openSignedIn } from './app.ts'

// jsdom applies none of the app's stylesheets, so only a browser shows whether the highlight beats the kit's row styles.
test('the current row in cook mode is filled, in Gather and in Cook', async ({ page }) => {
  await openSignedIn(page, '#/recipes/egg-fried-rice/cook')
  const current = page.locator('[aria-current="step"]')
  const transparent = 'rgba(0, 0, 0, 0)'
  await expect(current).toBeVisible()
  await expect(current).not.toHaveCSS('background-color', transparent)

  await page.getByRole('group', { name: 'Stage' }).getByRole('button', { name: 'Cook' }).click()
  await expect(current).toContainText('Scramble the eggs.')
  await expect(current).not.toHaveCSS('background-color', transparent)
})

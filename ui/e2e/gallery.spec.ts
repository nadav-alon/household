import { expect, test } from '@playwright/test'
import type { ColourMode } from '../src/ui/colourRoles.ts'

/** The schemes each gallery entry shows a panel for. */
const schemes: ColourMode[] = ['light', 'dark']

test('every gallery entry looks as its baseline in each scheme panel', async ({ page }) => {
  await page.goto('./')
  await page.evaluate(() => document.fonts.ready)
  const entries = page.locator('section.gallery-entry')
  const names = await entries.evaluateAll((sections) => sections.map((section) => section.id))
  expect(names.length).toBeGreaterThan(20)

  for (const name of names) {
    for (const scheme of schemes) {
      const panel = page.locator(`#${name} [data-scheme="${scheme}"]`)
      await expect(panel, `${name} has a ${scheme} panel`).toHaveCount(1)
      await expect.soft(panel).toHaveScreenshot(`${name}-${scheme}.png`)
    }
  }
})

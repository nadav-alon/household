import { expect, test, type Page } from '@playwright/test'

const historyLength = (page: Page) => page.evaluate(() => history.length)

/** Resolves once a traversal the page started has landed, so the next step does not race it. */
const settled = (page: Page) => page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 100)))

test.beforeEach(async ({ page }) => {
  await page.goto('./')
})

test('Back closes an open dialog and leaves history as it found it', async ({ page }) => {
  const before = await historyLength(page)
  await page.getByRole('button', { name: 'Open' }).click()
  await expect(page.getByRole('dialog', { name: 'Edit' })).toBeVisible()
  expect(await historyLength(page)).toBe(before + 1)

  await page.goBack()
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(page.getByTestId('closes')).toHaveText('1')
  expect(page.url()).toBe(new URL('./', page.url()).href)

  // The entry opening pushed is the only forward entry; a push now replaces it, so the length is what it was before opening.
  await page.evaluate(() => history.pushState(null, '', '#/elsewhere'))
  expect(await historyLength(page)).toBe(before + 1)
  await page.goBack()
  expect(page.url()).toBe(new URL('./', page.url()).href)
})

test('Escape closes an open dialog and pops the entry it pushed', async ({ page }) => {
  const before = await historyLength(page)
  await page.getByRole('button', { name: 'Open' }).click()
  await expect(page.getByRole('dialog', { name: 'Edit' })).toBeVisible()

  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(page.getByTestId('closes')).toHaveText('1')
  await settled(page)

  await page.evaluate(() => history.pushState(null, '', '#/elsewhere'))
  expect(await historyLength(page)).toBe(before + 1)
})

for (const way of ['Escape', 'Back'] as const) {
  test(`a dirty dialog asks before closing on ${way}, and declining keeps it open with Back still reaching it`, async ({ page }) => {
    await page.getByRole('button', { name: 'Open' }).click()
    await page.getByLabel('Unsaved edits').check()

    if (way === 'Escape') await page.keyboard.press('Escape')
    else await page.goBack()
    const prompt = page.getByRole('dialog', { name: 'Discard changes?' })
    await expect(prompt).toBeVisible()
    await expect(page.getByTestId('closes')).toHaveText('0')

    await prompt.getByRole('button', { name: 'Keep editing' }).click()
    await expect(prompt).toBeHidden()
    await settled(page)
    await expect(page.getByRole('dialog', { name: 'Edit' })).toBeVisible()
    await expect(page.getByTestId('closes')).toHaveText('0')

    // Back still reaches the dialog, not the page behind it.
    await page.goBack()
    await expect(page.getByRole('dialog', { name: 'Discard changes?' })).toBeVisible()
    await page.getByRole('button', { name: 'Discard' }).click()
    await expect(page.getByRole('dialog')).toBeHidden()
    await expect(page.getByTestId('closes')).toHaveText('1')
  })
}

test('closing and navigating at once does not lose the navigation', async ({ page }) => {
  await page.getByRole('button', { name: 'Open' }).click()
  await page.getByRole('button', { name: 'Close and navigate' }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
  await settled(page)
  await expect(page.getByTestId('route')).toHaveText('#/next')
  expect(new URL(page.url()).hash).toBe('#/next')
})

test('navigating inside an open dialog leaves history as the dialog found it once it closes', async ({ page }) => {
  await page.getByRole('button', { name: 'Open' }).click()
  await page.getByRole('button', { name: 'Navigate inside' }).click()
  await expect(page.getByTestId('route')).toHaveText('#/inner')

  await page.goBack()
  await expect(page.getByRole('dialog')).toBeHidden()
  await settled(page)
  expect(page.url()).toContain('/e2e/harness/')
})

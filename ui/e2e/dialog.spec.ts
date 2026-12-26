import { expect, test, type Page } from '@playwright/test'

const historyLength = (page: Page) => page.evaluate(() => history.length)

/**
 * A fixed 100 ms wait, not an observation: it gives a traversal the page started time to land before the next step.
 * Used only where the traversal changes nothing visible to wait on.
 */
const settled = (page: Page) => page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 100)))

test.beforeEach(async ({ page }) => {
  await page.goto('./')
})

test('a dialog opens on its first control, or on its title with focusTitle', async ({ page }) => {
  await page.getByRole('button', { name: 'Open', exact: true }).click()
  await expect(page.getByLabel('Unsaved edits')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()

  await page.getByRole('button', { name: 'Open on title' }).click()
  await expect(page.getByRole('heading', { name: 'Edit' })).toBeFocused()
})

test('Back closes an open dialog and pops the entry it pushed', async ({ page }) => {
  const before = await historyLength(page)
  await page.getByRole('button', { name: 'Open', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Edit' })).toBeVisible()
  expect(await historyLength(page)).toBe(before + 1)

  await page.goBack()
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(page.getByTestId('closes')).toHaveText('1')
  expect(page.url()).toBe(new URL('./', page.url()).href)

  // The entry opening pushed is the only forward entry; a push now replaces it. Back never shrinks `history.length` in a real browser, so the pop is proved by the length being
  // `before + 1` here; without it, it would be `before + 2`.
  await page.evaluate(() => history.pushState(null, '', '#/elsewhere'))
  expect(await historyLength(page)).toBe(before + 1)
  await page.goBack()
  expect(page.url()).toBe(new URL('./', page.url()).href)
})

test('Escape closes an open dialog and pops the entry it pushed', async ({ page }) => {
  const before = await historyLength(page)
  await page.getByRole('button', { name: 'Open', exact: true }).click()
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
    const before = await historyLength(page)
    await page.getByRole('button', { name: 'Open', exact: true }).click()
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

    // Back still reaches the dialog, not the page behind it: the prompt shows over the dialog, which is still open.
    await page.goBack()
    const again = page.getByRole('dialog', { name: 'Discard changes?' })
    await expect(again).toBeVisible()
    await expect(page.getByRole('dialog', { name: 'Edit' })).toBeVisible()
    await again.getByRole('button', { name: 'Discard' }).click()
    await expect(page.getByRole('dialog')).toBeHidden()
    await expect(page.getByTestId('closes')).toHaveText('1')
    await settled(page)
    // Both entries (the dialog's and the prompt's) are popped: a push now leaves one forward entry.
    expect(new URL(page.url()).hash).toBe('')
    await page.evaluate(() => history.pushState(null, '', '#/elsewhere'))
    expect(await historyLength(page)).toBe(before + 1)
  })
}

test('closing and navigating at once does not lose the navigation', async ({ page }) => {
  await page.getByRole('button', { name: 'Open', exact: true }).click()
  await page.getByRole('button', { name: 'Close and navigate' }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
  await settled(page)
  await expect(page.getByTestId('route')).toHaveText('#/next')
  expect(new URL(page.url()).hash).toBe('#/next')
})

test('navigating inside an open dialog leaves history as the dialog found it once it closes', async ({ page }) => {
  const before = await historyLength(page)
  await page.getByRole('button', { name: 'Open', exact: true }).click()
  await page.getByRole('button', { name: 'Navigate inside' }).click()
  await expect(page.getByTestId('route')).toHaveText('#/inner')

  await page.goBack()
  await expect(page.getByRole('dialog')).toBeHidden()
  await settled(page)
  expect(new URL(page.url()).hash).toBe('')
  await page.evaluate(() => history.pushState(null, '', '#/elsewhere'))
  expect(await historyLength(page)).toBe(before + 1)
})

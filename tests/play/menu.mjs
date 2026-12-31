/** Opens a garage page. The menu is only on the home view, so this goes back there first. */
export async function openPage(page, id) {
  if (await page.locator('.shut:visible').count()) await page.locator('.shut').click();
  await page.locator(`[data-tab=${id}]`).click();
}

import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { pages } from './pages';

const paths = [...pages.map(({ path }) => path), '/404.html'];
const wcagTags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

for (const path of paths) {
  test(`${path} has no detectable WCAG violations`, async ({ page }) => {
    await page.goto(path);
    // Closed job details would hide their text from the check.
    await page.evaluate(() => document.querySelectorAll('details').forEach((d) => (d.open = true)));
    const { violations } = await new AxeBuilder({ page }).withTags(wcagTags).analyze();
    expect(violations).toEqual([]);
  });

  test(`${path} reflows at 320 px without horizontal scrolling`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto(path);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
}

test('skip link moves focus to the main content', async ({ page, browserName }) => {
  await page.goto('/');
  // Safari on a Mac moves to links with Option and Tab, unless its settings say otherwise.
  const macSafari = browserName === 'webkit' && process.platform === 'darwin';
  await page.keyboard.press(macSafari ? 'Alt+Tab' : 'Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();
});

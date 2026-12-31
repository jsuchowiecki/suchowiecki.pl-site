import { expect, test } from '@playwright/test';

const monthsSince2014 = (year: number, month: number) => (year - 2014) * 12 + month - 1;

test('bars start and end at their dates on the wide axis', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const { today, axis, bars } = await page.locator('.chart').evaluate((chart) => {
    const box = (element: Element) => element.getBoundingClientRect();
    return {
      today: Number(getComputedStyle(chart).getPropertyValue('--months')),
      axis: { left: box(chart).left, width: box(chart).width },
      bars: [...chart.querySelectorAll('.chart-row')]
        .filter((row) => row.querySelector('a'))
        .map((row) => ({
          name: row.querySelector('a')!.textContent?.trim(),
          left: box(row.querySelector('.bar')!).left,
          right: box([...row.querySelectorAll('.bar')].at(-1)!).right,
        })),
    };
  });
  const x = (months: number) => axis.left + (months / today) * axis.width;
  const expected = {
    'Comarch Healthcare': [monthsSince2014(2019, 1), monthsSince2014(2021, 5)],
    Infermedica: [monthsSince2014(2021, 5), today],
    Meducase: [monthsSince2014(2026, 8), today],
  };
  expect(bars.map(({ name }) => name)).toEqual(Object.keys(expected));
  for (const [i, [from, to]] of Object.values(expected).entries()) {
    expect(Math.abs(bars[i]!.left - x(from!))).toBeLessThanOrEqual(2);
    expect(Math.abs(bars[i]!.right - x(to!))).toBeLessThanOrEqual(3);
  }
});

for (const width of [320, 390, 768, 1135, 1136, 1280, 1440, 1920]) {
  test(`names fit their bars and texts do not overlap at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    const problems = await page.locator('.chart').evaluate((chart) => {
      const found: string[] = [];
      const textBox = (element: Element) => {
        const range = document.createRange();
        range.selectNodeContents(element);
        return range.getBoundingClientRect();
      };
      const wide = getComputedStyle(chart.querySelector('.chart-years')!).display !== 'none';
      for (const name of wide ? chart.querySelectorAll('.chart-name') : []) {
        if (textBox(name).right > name.getBoundingClientRect().right + 1)
          found.push(`cut: ${name.textContent}`);
      }
      const texts = '.chart-name > *, .chart-years span, .chart-today, .bar:not(:empty)';
      const blocks = [...chart.querySelectorAll(texts)]
        .map((element) => ({ name: element.textContent, rect: textBox(element) }))
        .filter(({ rect }) => rect.width > 0);
      if (blocks.length < 8) found.push(`only ${blocks.length} texts measured`);
      blocks.forEach((a, i) =>
        blocks.slice(i + 1).forEach((b) => {
          const x = Math.min(a.rect.right, b.rect.right) - Math.max(a.rect.left, b.rect.left);
          const y = Math.min(a.rect.bottom, b.rect.bottom) - Math.max(a.rect.top, b.rect.top);
          if (x > 1 && y > 1) found.push(`overlap: ${a.name} and ${b.name}`);
        }),
      );
      return found;
    });
    expect(problems).toEqual([]);
  });
}

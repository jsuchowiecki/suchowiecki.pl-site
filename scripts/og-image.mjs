// Draws public/og.png, the picture for shared links. Run it again when the name, role or tools change.
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { site } from '../src/lib/site.ts';

const fonts = ['latin', 'latin-ext'].map((subset) =>
  readFileSync(
    `node_modules/@fontsource-variable/atkinson-hyperlegible-next/files/atkinson-hyperlegible-next-${subset}-wght-normal.woff2`,
    'base64',
  ),
);
const color = (name) => {
  const css = readFileSync('src/styles/global.css', 'utf8');
  return css.match(new RegExp(`--color-${name}: (#[0-9a-f]{6});`))[1];
};
const html = `<!doctype html><meta charset="utf-8" /><style>
  @font-face { font-family: L; font-weight: 200 800; src: url(data:font/woff2;base64,${fonts[0]}); }
  @font-face { font-family: E; font-weight: 200 800; src: url(data:font/woff2;base64,${fonts[1]}); }
  * { box-sizing: border-box; margin: 0; }
  body { display: grid; grid-template-rows: 1fr auto; width: 1200px; height: 630px; padding: 80px;
    background: ${color('bg')}; color: ${color('text')}; font: 400 30px/1.3 L, E; }
  h1 { font-size: 92px; font-weight: 500; line-height: 1.05; letter-spacing: -0.022em; }
  h1 + p { margin-top: 20px; font-size: 44px; color: ${color('muted')}; }
  ul { display: flex; gap: 14px; margin-top: 52px; padding: 0; list-style: none; }
  li { padding: 8px 20px; border: 2px solid ${color('line')}; border-radius: 6px; }
  footer { padding-top: 32px; border-top: 2px solid ${color('line')}; }
</style><main><h1>${site.name}</h1><p>${site.role}</p>
<ul>${site.tools.map((tool) => `<li>${tool}</li>`).join('')}</ul></main><footer>suchowiecki.pl</footer>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(html);
await page.evaluate(() => document.fonts.ready);
const fits = await page.evaluate(() =>
  [...document.querySelectorAll('h1, p, li, footer')].every((element) => {
    const { right, bottom } = element.getBoundingClientRect();
    return right <= 1120 && bottom <= 630;
  }),
);
if (!fits) throw new Error('The text does not fit the picture. Shorten the role or the tools.');
await page.screenshot({ path: 'public/og.png' });
await browser.close();
console.log('Saved public/og.png');

import { readFileSync } from 'node:fs';
import { expect, test, type APIRequestContext } from '@playwright/test';
import { pages } from './pages';

const robotsMeta = 'meta[name="robots"]';

/** Every page in the sitemap, case studies included, and the error page. */
async function builtPaths(request: APIRequestContext) {
  const sitemap = await (await request.get('/sitemap-0.xml')).text();
  const paths = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(
    ([, url]) => new URL(url!).pathname,
  );
  expect(paths).toEqual(expect.arrayContaining(pages.map(({ path }) => path)));
  return [...paths, '/404.html'];
}

for (const { path, heading } of pages) {
  test(`${path} renders with complete metadata`, async ({ page }) => {
    const problems: string[] = [];
    page.on('pageerror', (error) => problems.push(error.message));
    page.on('response', (response) => {
      if (response.status() >= 400) problems.push(`${response.status()} ${response.url()}`);
    });

    await page.goto(path);

    await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading);
    await expect(page).toHaveTitle(/Jędrzej Suchowiecki/);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      `https://suchowiecki.pl${path}`,
    );
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /\S/);
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', /\S/);
    expect(problems).toEqual([]);
  });

  test(`${path} matches the release mode for search engines`, async ({ page }) => {
    await page.goto(path);
    if (process.env['PUBLIC_RELEASE'] === 'true') {
      await expect(page.locator(robotsMeta)).toHaveCount(0);
    } else {
      await expect(page.locator(robotsMeta)).toHaveAttribute('content', 'noindex, nofollow');
    }
  });
}

test('main navigation reaches every section', async ({ page }) => {
  await page.goto('/');
  for (const { path, heading } of pages.slice(1)) {
    const link = page
      .getByRole('navigation', { name: 'Main' })
      .getByRole('link', { name: heading });
    await link.click();
    await expect(page).toHaveURL(path);
    await expect(link).toHaveAttribute('aria-current', 'page');
  }
});

test('experience starts with the main current job', async ({ page }) => {
  await page.goto('/experience/');
  await expect(page.getByRole('main').getByRole('heading', { level: 2 })).toHaveText([
    'Infermedica',
    'Meducase',
    'Comarch Healthcare',
    'Tools, and where I used them',
  ]);
});

test('a current job says what I do there, a past one what I did', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.jobs summary')).toHaveText([
    'What I do there',
    'What I do there',
    'What I did there',
  ]);
});

test('descriptions mention case studies only when some are published', async ({
  page,
  request,
}) => {
  const paths = await builtPaths(request);
  const published = paths.some((path) => /^\/engineering\/./.test(path));
  for (const path of paths) {
    await page.goto(path);
    const description = await page.locator('meta[name="description"]').getAttribute('content');
    await expect(page.locator('meta[property="og:description"]')).toHaveAttribute(
      'content',
      description!,
    );
    if (!published) expect(description, path).not.toMatch(/case stud/i);
  }
});

test('every internal link leads to a page and a section that exist', async ({ page, request }) => {
  const links = new Map<string, string>();
  for (const path of await builtPaths(request)) {
    await page.goto(path);
    const hrefs = await page
      .locator('a[href]')
      .evaluateAll((all) => all.map((a) => (a as HTMLAnchorElement).href));
    for (const href of hrefs) {
      if (new URL(href).origin === new URL(page.url()).origin) links.set(href, path);
    }
  }
  expect(links.size).toBeGreaterThan(pages.length);
  for (const [href, from] of links) {
    const { hash } = new URL(href);
    const response = await request.get(href);
    expect(response.status(), `${href} on ${from}`).toBe(200);
    if (hash) {
      expect(await response.text(), `${href} on ${from}`).toContain(
        `id="${decodeURIComponent(hash.slice(1))}"`,
      );
    }
  }
});

test('the pages work under the content security policy of the server', async ({
  page,
  request,
}) => {
  const policy = readFileSync('public/.htaccess', 'utf8').match(
    /Content-Security-Policy "([^"]+)"/,
  )?.[1];
  expect(policy).toContain("default-src 'none'");
  await page.route('**/*', async (route) => {
    const response = await route.fetch();
    const headers = { ...response.headers(), 'content-security-policy': policy! };
    await route.fulfill({ response, headers });
  });
  const blocked: string[] = [];
  page.on('console', (message) => {
    if (/content.security.policy/i.test(message.text())) blocked.push(message.text());
  });
  for (const path of await builtPaths(request)) {
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);
    await expect(page.locator('.sheet')).toHaveCSS('font-family', /Atkinson/);
  }
  expect(blocked).toEqual([]);
});

test('no employer is named in titles, descriptions, headings or intros', async ({
  page,
  request,
}) => {
  await page.goto('/experience/');
  const companies = await page
    .getByRole('main')
    .locator('h2')
    .filter({ hasNotText: 'Tools' })
    .allInnerTexts();
  expect(companies).toContain('Infermedica');

  for (const path of await builtPaths(request)) {
    await page.goto(path);
    const texts = await page
      .locator('title, h1, .lead, meta[name="description"], meta[property^="og:"]')
      .evaluateAll((all) => all.map((el) => el.getAttribute('content') ?? el.textContent ?? ''));
    expect(texts.length).toBeGreaterThanOrEqual(7);
    for (const company of companies) {
      expect(texts.join('\n').toLowerCase(), `${company} on ${path}`).not.toContain(
        company.toLowerCase(),
      );
    }
  }
});

test('every tool links to a job on the page', async ({ page }) => {
  await page.goto('/experience/');
  const links = page
    .getByRole('region', { name: 'Tools, and where I used them' })
    .getByRole('link');
  expect(await links.count()).toBeGreaterThan(0);
  for (const link of await links.all()) {
    const id = (await link.getAttribute('href'))!.slice(1);
    await expect(page.locator(`h2[id="${id}"]`)).toHaveText(await link.innerText());
  }
});

test('the home page links to the CV as a PDF', async ({ page, request }) => {
  await page.goto('/');
  const href = await page.getByRole('link', { name: 'CV (PDF)' }).getAttribute('href');
  const response = await request.get(href!);
  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toContain('application/pdf');
  expect((await response.body()).subarray(0, 5).toString()).toBe('%PDF-');
});

test('unknown address returns the 404 page', async ({ page }) => {
  const response = await page.goto('/does-not-exist/');
  expect(response?.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page not found');
});

test('draft case study is not published', async ({ request }) => {
  expect((await request.get('/engineering/template/')).status()).toBe(404);
  expect(await (await request.get('/sitemap-0.xml')).text()).not.toContain('template');
});

test('Engineering is in the menu only when it shows a case study', async ({ page }) => {
  await page.goto('/');
  const link = page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: 'Engineering' });
  const inMenu = (await link.count()) > 0;
  const response = await page.goto('/engineering/');
  expect(response?.status()).toBe(inMenu ? 200 : 404);
  if (inMenu) await expect(page.locator('.cases article').first()).toBeVisible();
  await page.goto('/about/');
  await expect(page.getByRole('heading', { name: 'This site has its own tests' })).toHaveCount(
    inMenu ? 0 : 1,
  );
});

test('role and main technologies are on the first screen', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText(/^Senior .*(QA|Quality)/i).first()).toBeInViewport({ ratio: 1 });
  const tools = page.getByRole('list', { name: 'Main technologies' }).getByRole('listitem');
  expect(await tools.count()).toBeGreaterThanOrEqual(3);
  for (const tool of await tools.all()) await expect(tool).toBeInViewport({ ratio: 1 });

  const names = await tools.allInnerTexts();
  await page.goto('/experience/');
  const known = await page.locator('.skills li > span:first-child').allInnerTexts();
  expect(known.join(', ').split(', ')).toEqual(expect.arrayContaining(names));
});

test('the e-mail address is on the first screen, before any scrolling', async ({ page }) => {
  await page.goto('/');
  const email = page.locator('.intro').getByRole('link', { name: 'jedrzej@suchowiecki.pl' });
  await expect(email).toHaveAttribute('href', 'mailto:jedrzej@suchowiecki.pl');
  await expect(email).toBeInViewport({ ratio: 1 });
});

test('/sitemap.xml exists for crawlers that look there and leads to every page', async ({
  request,
}) => {
  const index = await request.get('/sitemap.xml');
  expect(index.headers()['content-type']).toContain('xml');
  const [, list] = (await index.text()).match(/<loc>([^<]+)<\/loc>/) ?? [];
  expect(list).toBe('https://suchowiecki.pl/sitemap-0.xml');

  const urls = await (await request.get(new URL(list!).pathname)).text();
  for (const { path } of pages) expect(urls).toContain(`<loc>https://suchowiecki.pl${path}</loc>`);
});

test('the section about this site’s tests links to their code and their runs', async ({ page }) => {
  await page.goto('/engineering/');
  const section = page.getByRole('region', { name: 'This site has its own tests' });
  await expect(section.getByRole('link', { name: 'Read the tests on GitHub' })).toHaveAttribute(
    'href',
    'https://github.com/jsuchowiecki/suchowiecki.pl-site/tree/main/tests',
  );
  await expect(section.getByRole('link', { name: 'their runs' })).toHaveAttribute(
    'href',
    'https://github.com/jsuchowiecki/suchowiecki.pl-site/actions/workflows/ci.yml',
  );
});

test('shared links have a picture', async ({ page, request }) => {
  await page.goto('/');
  const url = await page.locator('meta[property="og:image"]').getAttribute('content');
  const response = await request.get(new URL(url!).pathname);
  expect(response.headers()['content-type']).toBe('image/png');
  const png = await response.body();
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
});

test('the home page shows experience before the engineering work', async ({ page }) => {
  await page.goto('/');
  const top = async (name: string) =>
    (await page.getByRole('heading', { level: 2, name, exact: true }).boundingBox())!.y;

  expect(await top('Experience')).toBeLessThan(await top('Engineering'));
  expect(await top('Engineering')).toBeLessThan(await top('About'));
});

const DEMOS = [
  { title: 'After midnight', id: 'after-midnight', code: 'case-studies/tree/main/after-midnight' },
  { title: 'Green but wrong', id: 'green-but-wrong', code: 'green-but-wrong' },
  {
    title: 'Waiting for green',
    id: 'waiting-for-green',
    code: 'case-studies/tree/main/waiting-for-green',
  },
];

for (const path of ['/', '/engineering/']) {
  test(`${path} lists the three demos before the shot timer`, async ({ page }) => {
    await page.goto(path);

    await expect(page.locator('.cases article .case-title')).toHaveText([
      ...DEMOS.map(({ title }) => title),
      /shot timer/i,
    ]);
  });

  for (const { title, id, code } of DEMOS) {
    test(`${path} links "${title}" to a full case study with its code`, async ({ page }) => {
      await page.goto(path);
      await page.locator('.cases article').getByRole('link', { name: title, exact: true }).click();

      await expect(page).toHaveURL(`/engineering/${id}/`);
      await expect(page.getByRole('article').getByRole('heading', { level: 2 })).toHaveText([
        'Problem',
        'Decision',
        'Result',
        'What I would change',
      ]);
      await expect(page.getByRole('article').getByRole('link', { name: 'GitHub' })).toHaveAttribute(
        'href',
        `https://github.com/jsuchowiecki/${code}`,
      );
      await expect(page.getByRole('article').getByRole('figure')).toBeVisible();
    });
  }
}

test('the icon is there as SVG and as ICO for browsers that ask for /favicon.ico', async ({
  page,
  request,
}) => {
  await page.goto('/');
  const links = await page
    .locator('link[rel="icon"]')
    .evaluateAll((icons) => icons.map((icon) => icon.getAttribute('href')));
  expect(links).toEqual(['/favicon.ico', '/favicon.svg']);

  const ico = await (await request.get('/favicon.ico')).body();
  // An ICO file starts with reserved 0, type 1, then the number of pictures.
  expect([ico.readUInt16LE(0), ico.readUInt16LE(2)]).toEqual([0, 1]);
  expect(ico.readUInt16LE(4)).toBeGreaterThanOrEqual(2);
});

test('the skydiving photo loads and has a description', async ({ page }) => {
  await page.goto('/about/');
  const photo = page.getByRole('img', { name: /freefall/ });
  await photo.scrollIntoViewIfNeeded();
  await expect(photo).toBeVisible();
  await expect
    .poll(() => photo.evaluate((image: HTMLImageElement) => image.naturalWidth))
    .toBeGreaterThan(0);
});

const NDA_NOTE = 'My client work is under NDA, so the case studies use invented examples.';

for (const path of ['/', '/engineering/']) {
  test(`${path} says why the case studies use invented examples`, async ({ page }) => {
    await page.goto(path);
    const note = page.getByRole('main').getByText(NDA_NOTE);
    await expect(note).toHaveCount(1);
    await expect(note).toBeVisible();
  });
}

for (const path of ['/', '/experience/']) {
  test(`${path} states the effects of the main job before its details, and once`, async ({
    page,
  }) => {
    await page.goto(path);
    const effects = page.getByRole('main').locator('p').filter({
      hasText:
        'A failed API or visual test now blocks the merge request, and the regression suite checks release candidates.',
    });
    await expect(effects).toHaveCount(1);
    await expect(effects).toBeVisible();
    await expect(effects.locator('xpath=ancestor::details')).toHaveCount(0);

    const text = await page.getByRole('main').innerText();
    expect(text.match(/blocks the merge request/g)).toHaveLength(1);
    expect(text.match(/release candidates/g)).toHaveLength(1);
  });
}

const COUNTER = 'https://jsuchowiecki.goatcounter.com/count';

test('every page has one script: the view counter, served by this site', async ({
  page,
  request,
}) => {
  for (const path of await builtPaths(request)) {
    await page.goto(path);
    const scripts = page.locator('script');
    await expect(scripts, path).toHaveCount(1);
    await expect(scripts).toHaveAttribute('src', '/count.js');
    await expect(scripts).toHaveAttribute('data-goatcounter', COUNTER);
  }
});

test('a visit to suchowiecki.pl is counted once, with its path, under the policy of the server', async ({
  page,
  request,
}) => {
  const policy = readFileSync('public/.htaccess', 'utf8').match(
    /Content-Security-Policy "([^"]+)"/,
  )?.[1];
  // The live address is answered by the local build, so the counter sees the real host name.
  await page.route('https://suchowiecki.pl/**', async (route) => {
    const { pathname } = new URL(route.request().url());
    const response = await request.get(pathname);
    const headers = { ...response.headers(), 'content-security-policy': policy! };
    await route.fulfill({ response, headers });
  });
  const views: URL[] = [];
  await page.route(`${COUNTER}*`, async (route) => {
    views.push(new URL(route.request().url()));
    await route.fulfill({ status: 200, contentType: 'image/gif', body: '' });
  });
  const blocked: string[] = [];
  page.on('console', (message) => {
    if (/content.security.policy/i.test(message.text())) blocked.push(message.text());
  });

  await page.goto('https://suchowiecki.pl/engineering/');
  await expect.poll(() => views.length).toBe(1);

  // Pictures may still be loading through the route above when the view has been counted.
  await page.unrouteAll({ behavior: 'ignoreErrors' });
  expect(views[0]!.searchParams.get('p')).toBe('/engineering/');
  expect(blocked).toEqual([]);
});

test('the tests themselves are not counted as views', async ({ page }) => {
  const views: string[] = [];
  await page.route('**://*.goatcounter.com/**', async (route) => {
    views.push(route.request().url());
    await route.abort();
  });
  const counterLoaded = page.waitForResponse('**/count.js');
  await page.goto('/');
  await counterLoaded;
  await page.goto('/about/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  expect(views).toEqual([]);
});

test('a page works when the counter is blocked', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/count.js', (route) => route.abort());
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Jędrzej Suchowiecki');
  await page.getByRole('navigation').getByRole('link', { name: 'About' }).click();
  await expect(page).toHaveURL(/\/about\/$/);
  expect(errors).toEqual([]);
});

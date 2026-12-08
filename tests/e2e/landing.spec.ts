import { expect, test } from '@playwright/test';

test.describe('prerendered landing pages', () => {
  test.use({ userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36' });

  test('the answer is in the HTML before any script runs', async ({ request }) => {
    const html = await (await request.get('/keyboards/german/at-sign/')).text();
    expect(html).toContain('<h1 class="m-0 text-3xl font-normal min-[760px]:text-[40px]">How to type @ on a German keyboard</h1>');
    expect(html).toContain('On Windows and Linux, press AltGr + Q. On a Mac, press Option + L.');
    expect(html).toMatch(/<link rel="canonical" href="https:\/\/[^"]+\/keyboards\/german\/at-sign\/" \/>/);
    expect(html).toContain('"@type":"BreadcrumbList"');
  });

  test('the map opens on the page keyboard with the symbol already looked up', async ({ page }) => {
    await page.goto('/keyboards/german/at-sign/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('How to type @ on a German keyboard');
    await expect(page.getByTestId('keyboard-name')).toHaveText('German keyboard on Windows.');
    const steps = page.getByRole('list', { name: 'How to type @' }).getByRole('listitem');
    await expect(steps.nth(0)).toContainText('Hold AltGr');
    await expect(steps.nth(1)).toContainText('Press Q');
    await expect(page.getByRole('heading', { name: /^Press the key/ })).toHaveCount(0);
  });

  test('the copy button at the top works before and without the app', async ({ browser, browserName }) => {
    test.skip(browserName !== 'chromium', 'Only Chromium lets a test read the clipboard');
    const context = await browser.newContext({ javaScriptEnabled: true, permissions: ['clipboard-read', 'clipboard-write'] });
    const page = await context.newPage();
    // Block the app itself, so only the page's own little script is left.
    await page.route('**/assets/*.js', (r) => r.abort());
    await page.goto('/symbols/em-dash/');
    await page.locator('[data-copy]').click();
    await expect(page.locator('[data-copied]')).toHaveText('Copied!');
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('—');
    await context.close();
  });

  test('home has crawlable links to keyboards and symbols', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'German', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Symbols on a German keyboard');
    await expect(page).toHaveURL(/\/keyboards\/german\/$/);
  });

  for (const js of [true, false]) {
    test(`the keyboard and symbol lists show on the first screen${js ? '' : ' without JavaScript'}`, async ({ browser }) => {
      const page = await browser.newPage({ javaScriptEnabled: js, viewport: { width: 1280, height: 800 } });
      await page.goto('/');
      await page.getByRole('link', { name: 'All keyboards' }).click();
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Keyboard layouts');
      await expect(page.getByRole('link', { name: 'German', exact: true })).toBeInViewport();
      await page.goto('/symbols/');
      await expect(page.getByRole('link', { name: /at sign/ })).toBeInViewport();
      await page.close();
    });
  }

  test('sitemap and robots', async ({ request }) => {
    const sitemap = await (await request.get('/sitemap.xml')).text();
    expect(sitemap).toContain('/keyboards/german/at-sign/</loc>');
    expect(sitemap).not.toContain('404');
    expect(await (await request.get('/robots.txt')).text()).toMatch(/Sitemap: https:\/\/.+\/sitemap\.xml/);
  });
});

test.describe('shortcut pages', () => {
  test.use({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15' });

  test('home links to them, and the table marks the visitor computer', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'All shortcuts for Windows, Mac and Linux' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Keyboard shortcuts');
    await expect(page.getByRole('columnheader', { name: 'Mac (yours)' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Screenshot on Windows: Win + Shift + S' })).toBeInViewport();
  });

  test('a page for another computer points to the visitor one', async ({ page }) => {
    await page.goto('/shortcuts/windows/screenshot/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('How to take a screenshot on Windows');
    await page.getByRole('link', { name: 'How to take a screenshot on a Mac' }).click();
    await expect(page.getByText('The whole screen', { exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: /How to take a screenshot on/ })).toHaveCount(0);
  });
});

test.describe('keyboard pictures', () => {
  test('are in the page itself, so they show without any script', async ({ browser }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false });
    const page = await ctx.newPage();
    await page.goto('/shortcuts/windows/copy-paste/');
    const first = page.locator('.kbpic').first();
    await expect(first).toBeVisible();
    await expect(first.getByText('Hold Ctrl, then press C.')).toBeVisible();
    await expect(page.getByText('The keyboards are drawn with US keys.', { exact: false })).toBeVisible();
    await ctx.close();
  });

  test('fit a 320 px phone without scrolling sideways', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    for (const path of ['/shortcuts/mac/screenshot/', '/fix/windows/number-pad/']) {
      await page.goto(path);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    }
  });

  test('move the letters to where the visitor layout has them', async ({ page }) => {
    // A French AZERTY layout as Chromium reports it: A and Q, Z and W swapped.
    await page.addInitScript(() => {
      const map = new Map([['KeyQ', 'a'], ['KeyA', 'q'], ['KeyW', 'z'], ['KeyZ', 'w'], ['KeyC', 'c']]);
      Object.defineProperty(navigator, 'keyboard', { value: { getLayoutMap: () => Promise.resolve(map) }, configurable: true });
    });
    await page.goto('/shortcuts/windows/undo-redo/');
    await expect(page.getByText('The letters are drawn where your keyboard has them.')).toBeVisible();
    // Ctrl + Z is now drawn on the key where KeyW sits, second in the top letter row.
    const z = page.locator('[data-ch="z"]').first();
    const w = await page.locator('#kb-pc-windows [data-k="KeyW"]').getAttribute('data-p');
    await expect(z).toHaveAttribute('transform', `translate(${w})`);
  });
});

test.describe('key not working pages', () => {
  test.use({ userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36' });

  test('home links to the hub, and the hub marks the visitor computer', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'All keyboard fixes for Windows, Mac and Linux' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Key not working?');
    const linux = page.locator('#at-sign-and-quote-swapped').getByRole('link', { name: 'Fix it on Linux' });
    await expect(linux).toHaveClass(/bg-hi/);
    await expect(page.locator('#at-sign-and-quote-swapped').getByRole('link', { name: 'Fix it on Windows' })).not.toHaveClass(/bg-hi/);
  });

  test('a fix for another computer points to the visitor one', async ({ page }) => {
    await page.goto('/fix/windows/wrong-characters/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Keyboard typing the wrong letters or symbols on Windows');
    await page.getByRole('link', { name: 'Keyboard typing the wrong letters or symbols on Linux' }).click();
    await expect(page.getByRole('heading', { name: 'KDE Plasma' })).toBeVisible();
    await expect(page.getByRole('link', { name: /Keyboard typing the wrong letters or symbols on/ })).toHaveCount(0);
  });

  // Vite preview answers every path with the app, so the sitemap is the check here.
  test('a problem a computer does not have gets no page there', async ({ request }) => {
    const sitemap = await (await request.get('/sitemap.xml')).text();
    expect(sitemap).toContain('/fix/mac/fn-lock/</loc>');
    expect(sitemap).not.toContain('/fix/mac/typing-replaces-text/');
  });
});

test.describe('dark mode', () => {
  // Even when the computer itself is set to dark, the paper map comes first.
  test.use({ colorScheme: 'dark' });

  test('is off until picked, then stays on across pages', async ({ page }) => {
    await page.goto('/shortcuts/');
    const html = page.locator('html');
    await expect(html).toHaveAttribute('data-theme', 'light');
    // The button names the map it switches to, so the words change with it.
    await page.getByRole('button', { name: 'Night map' }).click();
    await expect(html).toHaveAttribute('data-theme', 'dark');
    await expect(page.getByRole('button', { name: 'Night map' })).toHaveCount(0);

    await page.goto('/fix/');
    await expect(html).toHaveAttribute('data-theme', 'dark');
    await page.getByRole('button', { name: 'Day map' }).click();
    await expect(html).toHaveAttribute('data-theme', 'light');
    await expect(page.getByRole('button', { name: 'Night map' })).toBeVisible();
  });
});

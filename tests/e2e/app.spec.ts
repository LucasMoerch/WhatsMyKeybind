import { expect, test, type Page } from '@playwright/test';

async function lookUp(page: Page, query: string) {
  await page.getByRole('searchbox', { name: 'Find a symbol' }).fill(query);
}

const steps = (page: Page) => page.getByRole('list', { name: /^How to type / }).getByRole('listitem');
const key = (page: Page, code: string) => page.locator(`svg [data-code="${code}"]`);
const keyboardName = (page: Page) => page.getByTestId('keyboard-name');

const press = (page: Page, code: string, key: string, altGraph = false) =>
  page.evaluate(([c, k, g]) => {
    // A real key goes down and comes back up; without the keyup it stays lit on the diagram.
    for (const type of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(type, { code: c, key: k, bubbles: true, cancelable: true, modifierAltGraph: g } as KeyboardEventInit));
  }, [code, key, altGraph] as const);

/** Pick a keyboard by hand, the way a person would if detection got it wrong. */
async function pickMap(page: Page, computer: 'Mac' | 'Windows' | 'Linux', language: string) {
  const skip = page.getByRole('button', { name: "Skip, I'll pick from a list" });
  const wrong = page.getByRole('button', { name: 'Wrong map?' });
  await expect(skip.or(wrong)).toBeVisible();
  await (await skip.isVisible() ? skip : wrong).click();
  const chooser = page.getByRole('region', { name: 'Which map is yours?' });
  await chooser.getByRole('group', { name: 'Your computer' }).getByRole('button', { name: computer }).click();
  const common = chooser.getByRole('group', { name: 'Language printed on your keys' }).getByRole('button', { name: language, exact: true });
  if (await common.count()) await common.click();
  else {
    await chooser.getByRole('button', { name: 'More…' }).click();
    await chooser.getByLabel('Keyboard language').selectOption(language);
  }
  await chooser.getByRole('button', { name: 'Use this map' }).click();
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test.describe('on Linux', () => {
  test.use({ userAgent: 'Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0' });

  test('E-0 without a layout map, the clues find Linux Danish and @ is AltGr + 2', async ({ page }) => {
    // Headless Chromium returns an empty layout map and WebKit has none, so both ask.
    await expect(page.getByRole('heading', { name: 'Press the key just right of P' })).toBeVisible();
    await expect(key(page, 'BracketLeft').locator('path').first()).toHaveClass(/fill-ask/);
    // An English browser on a Danish layout. An AltGr press is set aside, not counted.
    await press(page, 'Digit2', '@', true);
    await expect(page.getByRole('alert')).toContainText('AltGr');
    await press(page, 'BracketLeft', 'å');
    await expect(page.getByText(/Clue 2/)).toBeVisible();
    await press(page, 'Semicolon', 'æ');
    // The one thing no browser can see, asked by picture, answered here with a real press of 1
    await expect(page.getByRole('heading', { name: 'Which one looks like yours?' })).toBeVisible();
    await page.keyboard.press('Digit1');

    await expect(keyboardName(page)).toHaveText('Danish keyboard on Linux.');
    // Picked from the buttons, the way someone who can't type @ would.
    const shelf = page.getByRole('region', { name: 'Pick a symbol' });
    await expect(shelf.getByRole('button').first()).toHaveText('æ');
    await shelf.getByRole('button', { name: /^@( |$)/ }).click();
    await expect(page.getByRole('textbox', { name: 'Try it here:' })).toBeFocused();
    await expect(steps(page)).toHaveText([/^1Hold AltGrBottom row, just right of the space bar/, /^2Press 2Top row, third from the left/]);
    await expect(key(page, 'AltRight')).toHaveAttribute('data-state', 'mark');
    await expect(key(page, 'Digit2')).toHaveAttribute('data-state', 'mark');
    // ~ is an accent key on Danish: AltGr + ¨, then the space bar
    await lookUp(page, '~');
    await expect(steps(page)).toHaveText([/^1Hold AltGr/, /^2Press ¨.*Nothing appears yet/, /^3Press the space bar/]);
    // Kept for the rest of the visit, so a reload does not ask again
    await page.reload();
    await expect(keyboardName(page)).toHaveText('Danish keyboard on Linux.');
    await expect(page.getByRole('heading', { name: /^Press / })).toHaveCount(0);
  });
});

test('E-0c "Not sure?" asks the clues even when the browser read the layout', async ({ page }) => {
  await pickMap(page, 'Linux', 'English (US)');
  await page.getByRole('button', { name: 'Wrong map?' }).click();
  await page.getByRole('button', { name: /Not sure\? Find it with a few key presses/ }).click();
  await expect(page.getByRole('heading', { name: /^Press / })).toBeVisible();
  // A real press of the key, not a made-up event
  await page.keyboard.press('BracketLeft');
  await expect(page.getByTestId('heard')).toContainText('Heard');
});

test('E-0b with a layout map, the first visit asks nothing', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Only Chromium has navigator.keyboard, and this map is a Linux one');
  // What Chromium on Linux returns for Danish, trimmed to the keys that tell layouts apart.
  await page.addInitScript(() => {
    const letters = 'abcdefghijklmnopqrstuvwxyz'.split('').map((c) => [`Key${c.toUpperCase()}`, c]);
    const digits = '0123456789'.split('').map((d) => [`Digit${d}`, d]);
    const rest = { Backquote: '½', Minus: '+', BracketLeft: 'å', BracketRight: '¨', Semicolon: 'æ', Quote: 'ø', Backslash: "'", IntlBackslash: '<', Comma: ',', Period: '.', Slash: '-' };
    const map = new Map([...letters, ...digits, ...Object.entries(rest)] as [string, string][]);
    Object.defineProperty(navigator, 'keyboard', { value: { getLayoutMap: () => Promise.resolve(map) }, configurable: true });
  });
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Which one looks like yours?' })).toBeVisible();
  await page.getByRole('button', { name: 'Wide, one row' }).click();
  // A wide Enter is common on boards with no key left of Z, so that gets one look.
  await page.getByRole('button', { name: 'A key before Z' }).click();
  // Playwright's desktop Chrome claims to be Windows, so only the layout is checked here.
  await expect(keyboardName(page)).toContainText('Danish keyboard');
  await expect(page.getByRole('heading', { name: /^Press / })).toHaveCount(0);
  // No jargon on the page
  await expect(page.getByText(/\b(ISO|ANSI|TKL|keycaps?|profile|OS)\b/i)).toHaveCount(0);
});

test('E-1 "Wrong map?" switches the keyboard and the answer follows', async ({ page }) => {
  await pickMap(page, 'Mac', 'Danish');
  await expect(keyboardName(page)).toHaveText('Danish keyboard on Mac.');
  await lookUp(page, '@');
  await expect(steps(page)).toHaveText([/^1Hold Option/, /^2Press '/]);
  await pickMap(page, 'Windows', 'English (US)');
  await expect(keyboardName(page)).toHaveText('English (US) keyboard on Windows.');
  await expect(steps(page)).toHaveText([/^1Hold Shift/, /^2Press 2/]);
  await expect(key(page, 'IntlBackslash')).toHaveCount(0);
});

test('E-3 dead keys say nothing appears yet, and a symbol no key types gets plain words', async ({ page }) => {
  await pickMap(page, 'Windows', 'windows-en-extended');
  await lookUp(page, 'ê');
  await expect(steps(page)).toHaveText([/^1Hold Shift/, /^2Press 6.*Nothing appears yet/, /^3Press E/]);
  for (const code of ['Digit6', 'KeyE']) await expect(key(page, code)).toHaveAttribute('data-state', 'mark');

  // ✓ is not in the curated index, so this also covers the ad-hoc glyph path
  await lookUp(page, '✓');
  await expect(page.getByText('Your keyboard has no key for ✓')).toBeVisible();
  await expect(page.getByText(/Win \+ \./)).toBeVisible();
  await expect(page.locator('svg [data-state="mark"]')).toHaveCount(0);
});

test('E-5 a pressed key lights up on the diagram', async ({ page }) => {
  await pickMap(page, 'Windows', 'Danish');
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  await page.keyboard.down('KeyQ');
  await expect(key(page, 'KeyQ')).toHaveAttribute('data-state', 'pressed');
  await page.keyboard.up('KeyQ');
  await expect(key(page, 'KeyQ')).toHaveAttribute('data-state', 'none');

  // Mocked event for a key the host keyboard may not have
  await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'IntlBackslash', key: '<', location: 0 })));
  await expect(key(page, 'IntlBackslash')).toHaveAttribute('data-state', 'pressed');
});

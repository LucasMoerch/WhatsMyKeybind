import { expect, test, type Page } from '@playwright/test';

interface NewProfile {
  name: string;
  os: 'macos' | 'windows' | 'linux';
  osLayout: string;
  keycaps?: string;
  shape: 'ansi' | 'iso' | 'jis';
  size: '60' | 'tkl';
}

const OS = { macos: 'macOS', windows: 'Windows', linux: 'Linux' };
const SHAPE = { ansi: 'No (ANSI)', iso: 'Yes (ISO)', jis: 'Japanese (JIS)' };
const SIZE = { tkl: 'Yes (TKL or full)', '60': 'No (60%)' };

async function addKeyboard(page: Page, p: NewProfile) {
  await page.getByRole('button', { name: '+ Add keyboard' }).click();
  const form = page.getByRole('form', { name: 'Keyboard profile' });
  await form.getByLabel('Name', { exact: true }).fill(p.name);
  await form.getByRole('radio', { name: OS[p.os] }).click();
  await form.getByLabel('OS input source', { exact: true }).selectOption(p.osLayout);
  if (p.keycaps && p.keycaps !== p.osLayout) {
    await form.getByLabel(/printed keys match/i).uncheck();
    await form.getByLabel('Printed keycaps', { exact: true }).selectOption(p.keycaps);
  }
  await form.getByRole('radio', { name: SHAPE[p.shape] }).click();
  await form.getByRole('radio', { name: SIZE[p.size] }).click();
  await form.getByRole('button', { name: 'Add keyboard' }).click();
  await expect(form).toBeHidden();
  await expect(keyboard(page, p.name)).toHaveAttribute('aria-checked', 'true');
}

const keyboard = (page: Page, name: string) => page.getByRole('radiogroup', { name: 'Active keyboard' }).getByRole('radio', { name, exact: true });

async function lookUp(page: Page, query: string, name: RegExp) {
  await page.getByRole('searchbox', { name: 'Find a symbol' }).fill(query);
  await page.getByRole('list', { name: 'Search results' }).getByRole('button', { name }).first().click();
}

const best = (page: Page) => page.getByRole('region', { name: /how to type/i }).getByRole('listitem').first();
const key = (page: Page, code: string) => page.locator(`svg [data-code="${code}"]`);

test.beforeEach(async ({ page }, info) => {
  await page.goto('/');
  if (info.title.startsWith('E-0')) return;
  await page.getByRole('button', { name: 'Skip and guess' }).click();
  await expect(keyboard(page, 'This computer')).toBeVisible();
});

const press = (page: Page, code: string, key: string, altGraph = false) =>
  page.evaluate(([c, k, g]) => {
    // A real key goes down and comes back up; without the keyup it stays lit on the diagram.
    for (const type of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(type, { code: c, key: k, bubbles: true, cancelable: true, modifierAltGraph: g } as KeyboardEventInit));
  }, [code, key, altGraph] as const);

test('E-0 first visit asks one question at a time, and Linux Danish gets @ on AltGr + 2', async ({ page }) => {
  await expect(page.getByRole('heading', { name: 'Which computer is this?' })).toBeVisible();
  await page.getByRole('group', { name: 'Operating system' }).getByRole('button', { name: /Linux/ }).click();
  await expect(page.getByRole('heading', { name: /^Press / })).toBeVisible();
  // An English browser on a Danish layout. An AltGr press is set aside, not counted.
  await press(page, 'Digit2', '@', true);
  await expect(page.getByRole('alert')).toContainText('AltGr');
  await press(page, 'BracketLeft', 'å');
  await press(page, 'Semicolon', 'æ');
  await expect(page.getByTestId('onboard-layout')).toContainText('Danish');
  await page.getByRole('group', { name: 'Physical shape' }).getByRole('button', { name: /^Yes/ }).click();

  await expect(keyboard(page, 'This computer')).toHaveAttribute('aria-checked', 'true');
  await page.getByRole('button', { name: /^@ COMMERCIAL AT/ }).click();
  await expect(best(page).locator('kbd')).toHaveText(['AltGr', '2']);
  await expect(key(page, 'Digit2')).toHaveAttribute('data-state', 'target');
  // A reload does not ask again
  await page.reload();
  await expect(keyboard(page, 'This computer')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Which computer is this?' })).toHaveCount(0);
});

test('E-1 two profiles, switching updates the @ keybind', async ({ page }) => {
  await addKeyboard(page, { name: 'MacBook Built-in Danish ISO', os: 'macos', osLayout: 'macos-da', shape: 'iso', size: 'tkl' });
  await addKeyboard(page, { name: 'Wooting 60HE US ANSI', os: 'macos', osLayout: 'macos-da', keycaps: 'macos-en', shape: 'ansi', size: '60' });

  await lookUp(page, '@', /COMMERCIAL AT/);
  // US keycaps: the key that types @ under Apple Danish is printed "\"
  await expect(best(page).locator('kbd')).toHaveText(['Option', '\\']);
  await expect(key(page, 'Backslash')).toHaveAttribute('data-state', 'target');
  await expect(key(page, 'AltLeft')).toHaveAttribute('data-state', 'modifier');

  await keyboard(page, 'MacBook Built-in Danish ISO').click();
  // Danish keycaps print ' on the same key
  await expect(best(page).locator('kbd')).toHaveText(['Option', "'"]);

  await addKeyboard(page, { name: 'Office PC', os: 'windows', osLayout: 'windows-en', shape: 'ansi', size: 'tkl' });
  await expect(best(page).locator('kbd')).toHaveText(['Shift', '2']);
});

test('E-2 diagram switches ANSI, ISO, JIS and 60%, TKL', async ({ page }) => {
  await addKeyboard(page, { name: 'Board', os: 'windows', osLayout: 'windows-en', shape: 'ansi', size: 'tkl' });
  const shape = page.getByRole('radiogroup', { name: 'Shape' });
  const size = page.getByRole('radiogroup', { name: 'Diagram size' });
  await expect(key(page, 'IntlBackslash')).toHaveCount(0);
  await expect(key(page, 'F1')).toHaveCount(1);
  await shape.getByRole('radio', { name: 'ISO' }).click();
  await expect(key(page, 'IntlBackslash')).toHaveCount(1);
  await shape.getByRole('radio', { name: 'JIS' }).click();
  await expect(key(page, 'IntlRo')).toHaveCount(1);
  await expect(key(page, 'IntlYen')).toHaveCount(1);
  await expect(key(page, 'IntlBackslash')).toHaveCount(0);
  await size.getByRole('radio', { name: '60%' }).click();
  await expect(key(page, 'F1')).toHaveCount(0);
  await expect(key(page, 'ArrowUp')).toHaveCount(0);
  await size.getByRole('radio', { name: 'TKL' }).click();
  await shape.getByRole('radio', { name: 'ANSI' }).click();
  await expect(key(page, 'ArrowUp')).toHaveCount(1);
  await expect(key(page, 'IntlRo')).toHaveCount(0);
});

test('E-3 dead-key sequence and unmapped fallback', async ({ page }) => {
  await addKeyboard(page, { name: 'US Intl', os: 'windows', osLayout: 'windows-en-extended', keycaps: 'windows-en', shape: 'ansi', size: 'tkl' });
  await lookUp(page, 'ê', /CIRCUMFLEX/);
  const dead = page.getByRole('region', { name: /how to type/i }).getByRole('listitem').filter({ hasText: 'Dead key sequence' }).first();
  await expect(dead).toBeVisible();
  await expect(dead.locator('ol > li').nth(0).locator('kbd')).toHaveText(['Shift', '6']);
  await expect(dead.locator('ol > li').nth(1).locator('kbd')).toHaveText(['E']);
  // the only option, so it is already on the diagram
  await expect(dead.getByRole('button', { name: /shown on diagram/i })).toHaveAttribute('aria-pressed', 'true');
  await expect(key(page, 'Digit6').locator('[data-step]')).toHaveText('1');
  await expect(key(page, 'KeyE').locator('[data-step]')).toHaveText('2');

  // ✓ is not in the curated index, so this also covers the ad-hoc glyph path
  await lookUp(page, '✓', /U\+2713|CHECK MARK/);
  await expect(best(page)).toContainText('Unicode input');
  await expect(best(page)).toContainText('Win + .');
});

test('E-4 calibration with dispatched key events detects ANSI/ISO mismatches', async ({ page }) => {
  await addKeyboard(page, { name: 'Wooting on Mac', os: 'macos', osLayout: 'macos-en', shape: 'iso', size: '60' });
  const openCalibration = async () => {
    await page.getByRole('button', { name: /adjust wooting on mac/i }).click();
    await page.getByRole('button', { name: 'Check with a few key presses' }).click();
  };
  await openCalibration();
  const wizard = page.getByRole('dialog', { name: 'Calibration' });
  const capture = wizard.getByRole('textbox', { name: 'Calibration key capture' });
  const press = (code: string, keyValue: string) => capture.dispatchEvent('keydown', { code, key: keyValue, bubbles: true, cancelable: true });

  await press('Backquote', '<');
  await wizard.getByRole('button', { name: /skip/i }).click();
  await press('BracketLeft', 'å');
  await press('Semicolon', 'æ');
  await expect(wizard.getByTestId('calibration-shape')).toHaveText('ANSI');
  // The profile claimed ISO, and Apple Danish loses its $ key on an ANSI board
  await expect(wizard.getByRole('note').filter({ hasText: 'your profile says ISO' })).toBeVisible();
  await expect(wizard.getByRole('note').filter({ hasText: 'no key left of Z' })).toContainText('$');
  await wizard.getByRole('button', { name: /^Use Danish/ }).first().click();
  const summary = page.getByRole('button', { name: /adjust wooting on mac/i });
  await expect(summary).toContainText('Danish');
  await expect(summary).toContainText('ANSI');

  // A real ISO Mac board reports the top-left key as IntlBackslash
  await openCalibration();
  await press('IntlBackslash', '$');
  await expect(wizard.getByRole('note').filter({ hasText: 'normal for ISO keyboards on a Mac' })).toBeVisible();
});

test('E-5 live tester highlights the pressed key and shows code and key', async ({ page }) => {
  await addKeyboard(page, { name: 'Board', os: 'windows', osLayout: 'windows-da', shape: 'iso', size: 'tkl' });
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  await page.keyboard.down('KeyQ');
  await expect(key(page, 'KeyQ')).toHaveAttribute('data-state', 'pressed');
  await expect(page.getByTestId('tester-code')).toHaveText('KeyQ');
  await expect(page.getByTestId('tester-key')).toHaveText('q');
  await page.keyboard.up('KeyQ');
  await expect(key(page, 'KeyQ')).toHaveAttribute('data-state', 'none');

  // Mocked event for a key the host keyboard may not have
  await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'IntlBackslash', key: '<', location: 0 })));
  await expect(key(page, 'IntlBackslash')).toHaveAttribute('data-state', 'pressed');
  await expect(page.getByTestId('tester-code')).toHaveText('IntlBackslash');
  await expect(page.getByTestId('tester-key')).toHaveText('<');
});

test('E-6 profiles survive export via URL hash and a reload', async ({ page, browser }) => {
  await addKeyboard(page, { name: 'Shared Wooting æøå', os: 'linux', osLayout: 'linux-dk', keycaps: 'linux-us', shape: 'ansi', size: '60' });
  await page.getByRole('button', { name: 'Share or back up keyboards' }).click();
  await page.getByRole('button', { name: 'Create share link' }).click();
  const link = await page.getByLabel('Share link').inputValue();
  expect(link).toMatch(/#s=[A-Za-z0-9_-]+$/);

  const fresh = await browser.newContext();
  const other = await fresh.newPage();
  await other.goto(link);
  await expect(other.getByRole('status').filter({ hasText: 'Imported 2 profile' })).toBeVisible();
  await expect(keyboard(other, 'Shared Wooting æøå')).toBeVisible();
  expect(new URL(other.url()).hash).toBe('');
  await other.reload();
  await expect(keyboard(other, 'Shared Wooting æøå')).toBeVisible();
  await fresh.close();
});

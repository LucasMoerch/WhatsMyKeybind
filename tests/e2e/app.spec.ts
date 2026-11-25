import { expect, test, type Page } from '@playwright/test';

interface NewProfile {
  name: string;
  os: 'macos' | 'windows' | 'linux';
  osLayout: string;
  keycaps: string;
  shape: 'ansi' | 'iso' | 'jis';
  size: '60' | 'tkl';
}

async function createProfile(page: Page, p: NewProfile) {
  await page.getByRole('button', { name: 'New profile' }).first().click();
  const form = page.getByRole('form', { name: 'Keyboard profile' });
  await form.getByLabel('Name', { exact: true }).fill(p.name);
  await form.getByLabel('Operating system', { exact: true }).selectOption(p.os);
  await form.getByLabel('OS input source', { exact: true }).selectOption(p.osLayout);
  await form.getByLabel('Printed keycaps', { exact: true }).selectOption(p.keycaps);
  await form.getByLabel('Physical shape', { exact: true }).selectOption(p.shape);
  await form.getByLabel('Size', { exact: true }).selectOption(p.size);
  await form.getByRole('button', { name: 'Save profile' }).click();
  await expect(form).toBeHidden();
}

async function lookUp(page: Page, query: string, name: RegExp) {
  await page.getByRole('searchbox', { name: 'Find a symbol' }).fill(query);
  await page.getByRole('button', { name }).first().click();
}

const answer = (page: Page) => page.getByRole('region', { name: /how to type/i });
const key = (page: Page, code: string) => page.locator(`svg [data-code="${code}"]`);

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'WhatsMyKeybind' })).toBeVisible();
});

test('E-1 two profiles, switching updates the @ keybind', async ({ page }) => {
  await createProfile(page, { name: 'MacBook Built-in Danish ISO', os: 'macos', osLayout: 'macos-da', keycaps: 'macos-da', shape: 'iso', size: 'tkl' });
  await createProfile(page, { name: 'Wooting 60HE US ANSI', os: 'macos', osLayout: 'macos-da', keycaps: 'macos-en', shape: 'ansi', size: '60' });

  await lookUp(page, '@', /COMMERCIAL AT/);
  const best = answer(page).getByRole('listitem').first();
  // US keycaps: the key that types @ under Apple Danish is printed "\"
  await expect(best.locator('kbd')).toHaveText(['Option', '\\']);
  await expect(key(page, 'Backslash')).toHaveAttribute('data-state', 'target');
  await expect(key(page, 'AltLeft')).toHaveAttribute('data-state', 'modifier');

  await page.getByLabel('Active keyboard').selectOption({ label: 'MacBook Built-in Danish ISO' });
  // Danish keycaps print ' on the same key
  await expect(answer(page).getByRole('listitem').first().locator('kbd')).toHaveText(['Option', "'"]);

  await createProfile(page, { name: 'Office PC', os: 'windows', osLayout: 'windows-en', keycaps: 'windows-en', shape: 'ansi', size: 'tkl' });
  await expect(answer(page).getByRole('listitem').first().locator('kbd')).toHaveText(['Shift', '2']);
});

test('E-2 diagram switches ANSI, ISO, JIS and 60%, TKL', async ({ page }) => {
  await createProfile(page, { name: 'Board', os: 'windows', osLayout: 'windows-en', keycaps: 'windows-en', shape: 'ansi', size: 'tkl' });
  await expect(key(page, 'IntlBackslash')).toHaveCount(0);
  await expect(key(page, 'F1')).toHaveCount(1);
  await page.getByRole('radio', { name: 'ISO' }).check();
  await expect(key(page, 'IntlBackslash')).toHaveCount(1);
  await page.getByRole('radio', { name: 'JIS' }).check();
  await expect(key(page, 'IntlRo')).toHaveCount(1);
  await expect(key(page, 'IntlYen')).toHaveCount(1);
  await expect(key(page, 'IntlBackslash')).toHaveCount(0);
  await page.getByRole('radio', { name: '60%' }).check();
  await expect(key(page, 'F1')).toHaveCount(0);
  await expect(key(page, 'ArrowUp')).toHaveCount(0);
  await page.getByRole('radio', { name: 'TKL' }).check();
  await page.getByRole('radio', { name: 'ANSI' }).check();
  await expect(key(page, 'ArrowUp')).toHaveCount(1);
  await expect(key(page, 'IntlRo')).toHaveCount(0);
});

test('E-3 dead-key sequence and unmapped fallback', async ({ page }) => {
  await createProfile(page, { name: 'US Intl', os: 'windows', osLayout: 'windows-en-extended', keycaps: 'windows-en', shape: 'ansi', size: 'tkl' });
  await lookUp(page, 'ê', /CIRCUMFLEX/);
  const dead = answer(page).getByRole('listitem').filter({ hasText: 'Dead key sequence' }).first();
  await expect(dead).toBeVisible();
  await expect(dead.locator('ol > li').nth(0).locator('kbd')).toHaveText(['Shift', '6']);
  await expect(dead.locator('ol > li').nth(1).locator('kbd')).toHaveText(['E']);
  // the only option, so it is already on the diagram
  await expect(dead.getByRole('button', { name: /shown on diagram/i })).toHaveAttribute('aria-pressed', 'true');
  await expect(key(page, 'Digit6').locator('[data-step]')).toHaveText('1');
  await expect(key(page, 'KeyE').locator('[data-step]')).toHaveText('2');

  // ✓ is not in the curated index, so this also covers the ad-hoc glyph path
  await lookUp(page, '✓', /U\+2713|CHECK MARK/);
  const fallback = answer(page).getByRole('listitem').first();
  await expect(fallback).toContainText('Unicode input');
  await expect(fallback).toContainText('Win + .');
});

test('E-4 calibration with dispatched key events detects ANSI/ISO mismatches', async ({ page }) => {
  await createProfile(page, { name: 'Wooting on Mac', os: 'macos', osLayout: 'macos-en', keycaps: 'macos-en', shape: 'iso', size: '60' });
  await page.getByRole('button', { name: 'Calibrate this keyboard' }).click();
  const wizard = page.getByRole('dialog', { name: 'Calibration' });
  const capture = wizard.getByRole('textbox', { name: 'Calibration key capture' });
  const press = async (code: string, keyValue: string) => {
    await capture.dispatchEvent('keydown', { code, key: keyValue, bubbles: true, cancelable: true });
  };

  await press('Backquote', '<');
  await wizard.getByRole('button', { name: /skip/i }).click();
  await press('BracketLeft', 'å');
  await press('Semicolon', 'æ');
  await expect(wizard.getByTestId('calibration-shape')).toHaveText('ANSI');
  // The profile claimed ISO, and Apple Danish loses its $ key on an ANSI board
  await expect(wizard.getByRole('note').filter({ hasText: 'your profile says ISO' })).toBeVisible();
  await expect(wizard.getByRole('note').filter({ hasText: 'no key left of Z' })).toContainText('$');
  await wizard.getByRole('button', { name: /^Use Danish/ }).first().click();
  await expect(page.getByText(/macOS with Danish input, on a ANSI 60% board/)).toBeVisible();

  // A real ISO Mac board reports the top-left key as IntlBackslash
  await page.getByRole('button', { name: 'Calibrate this keyboard' }).click();
  await press('IntlBackslash', '$');
  await expect(wizard.getByRole('note').filter({ hasText: 'normal for ISO keyboards on a Mac' })).toBeVisible();
});

test('E-5 live tester highlights the pressed key and shows code and key', async ({ page }) => {
  await createProfile(page, { name: 'Board', os: 'windows', osLayout: 'windows-da', keycaps: 'windows-da', shape: 'iso', size: 'tkl' });
  const tester = page.getByRole('textbox', { name: 'Keystroke tester' });
  await tester.click();
  await page.keyboard.down('KeyQ');
  await expect(key(page, 'KeyQ')).toHaveAttribute('data-state', 'pressed');
  await expect(page.getByTestId('tester-code')).toHaveText('KeyQ');
  await expect(page.getByTestId('tester-key')).toHaveText('q');
  await page.keyboard.up('KeyQ');
  await expect(key(page, 'KeyQ')).toHaveAttribute('data-state', 'none');

  // Mocked event for a key the host keyboard may not have
  await tester.dispatchEvent('keydown', { code: 'IntlBackslash', key: '<', location: 0, bubbles: true });
  await expect(key(page, 'IntlBackslash')).toHaveAttribute('data-state', 'pressed');
  await expect(page.getByTestId('tester-code')).toHaveText('IntlBackslash');
  await expect(page.getByTestId('tester-key')).toHaveText('<');
});

test('E-6 profiles survive export via URL hash and a reload', async ({ page, browser }) => {
  await createProfile(page, { name: 'Shared Wooting æøå', os: 'linux', osLayout: 'linux-dk', keycaps: 'linux-us', shape: 'ansi', size: '60' });
  await page.getByRole('button', { name: 'Create share link' }).click();
  const link = await page.getByLabel('Share link').inputValue();
  expect(link).toMatch(/#s=[A-Za-z0-9_-]+$/);

  const fresh = await browser.newContext();
  const other = await fresh.newPage();
  await other.goto(link);
  await expect(other.getByRole('status').filter({ hasText: 'Imported 1 profile' })).toBeVisible();
  await expect(other.getByLabel('Active keyboard')).toHaveValue(/.+/);
  await expect(other.getByLabel('Active keyboard').locator('option:checked')).toHaveText('Shared Wooting æøå');
  expect(new URL(other.url()).hash).toBe('');
  await other.reload();
  await expect(other.getByLabel('Active keyboard').locator('option:checked')).toHaveText('Shared Wooting æøå');
  await fresh.close();
});

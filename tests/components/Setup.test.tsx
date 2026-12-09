import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../../src/components/App';
import { clearDataCache } from '../../src/lib/data';
import { layout } from '../helpers';
import { fixtureFetch } from './fixtures';

const remembered = () => JSON.parse(sessionStorage.getItem('wmk.keyboard.v1') ?? 'null');
const keyboardName = () => screen.findByTestId('keyboard-name');
/** The last setup question on ISO keyboards; the tall Enter is the common one. */
const answerEnter = async (wide = false) => fireEvent.click(await screen.findByRole('button', { name: wide ? 'Wide, one row' : 'Tall, two rows' }));
/** Only after a wide Enter: is there a key between left Shift and Z? */
const answerShift = async (hasKey: boolean) => fireEvent.click(await screen.findByRole('button', { name: hasKey ? 'A key before Z' : 'Long Shift, then Z' }));

function withLayoutMap(id: string) {
  const map = new Map<string, string>();
  for (const [code, entry] of Object.entries(layout(id).keys)) if (typeof entry.normal === 'string') map.set(code, entry.normal);
  Object.defineProperty(navigator, 'keyboard', { value: { getLayoutMap: () => Promise.resolve(map) }, configurable: true });
}

function onLinux() {
  Object.defineProperty(navigator, 'userAgent', { value: 'Mozilla/5.0 (X11; Linux x86_64) Firefox/140.0', configurable: true });
}

describe('detecting the keyboard', () => {
  beforeEach(() => {
    clearDataCache();
    sessionStorage.clear();
    vi.stubGlobal('fetch', vi.fn(fixtureFetch()));
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    Reflect.deleteProperty(navigator, 'keyboard');
    Reflect.deleteProperty(navigator, 'userAgent');
  });

  it('U-DET-1 with a layout map (Chromium) nothing is asked and nothing is saved', async () => {
    withLayoutMap('windows-da');
    render(<App />);
    // No browser can see the Enter key, so that is the one thing asked, by picture.
    expect(await screen.findByRole('heading', { name: 'Which one looks like yours?' })).toBeVisible();
    expect(screen.queryByRole('heading', { name: /^Press / })).toBeNull();
    expect(remembered()).toBeNull();
    await answerEnter(true);
    // A wide Enter is usually an ANSI board, so the left end gets one look too.
    await answerShift(true);
    expect(await keyboardName()).toHaveTextContent('Danish keyboard on Windows.');
    expect(document.querySelector('[data-code="Enter"]')?.getAttribute('data-state')).toBe('none');
    // The answer is kept for this visit so a reload does not ask again.
    expect(remembered()).toMatchObject({ layoutId: 'windows-da', wideEnter: true, shape: 'iso', shapeAssumed: false });
  });

  it('a tall Enter settles it, with no question about the left end', async () => {
    withLayoutMap('windows-da');
    render(<App />);
    await answerEnter(false);
    expect(await keyboardName()).toHaveTextContent('Danish keyboard on Windows.');
    expect(remembered()).toMatchObject({ shape: 'iso', shapeAssumed: false, wideEnter: false });
  });

  it('a wide Enter and a long Shift draw the board without the key left of Z', async () => {
    withLayoutMap('windows-da');
    render(<App />);
    await answerEnter(true);
    await answerShift(false);
    expect(await keyboardName()).toHaveTextContent('Danish keyboard on Windows.');
    expect(document.querySelector('[data-code="IntlBackslash"]')).toBeNull();
    expect(remembered()).toMatchObject({ shape: 'ansi', shapeAssumed: false });
  });

  it('U-DET-1b pressing 2 answers the Enter question, by the key and not the character', async () => {
    withLayoutMap('windows-da');
    render(<App />);
    await screen.findByRole('heading', { name: 'Which one looks like yours?' });
    // On a French keyboard this key types é without Shift; it is still the 2 key.
    fireEvent.keyDown(window, { code: 'Digit2', key: 'é' });
    await screen.findByRole('button', { name: 'Long Shift, then Z' });
    fireEvent.keyDown(window, { code: 'Digit2', key: 'é' });
    expect(await keyboardName()).toHaveTextContent('Danish keyboard on Windows.');
    expect(remembered()).toMatchObject({ wideEnter: true, shape: 'ansi' });
  });

  it('U-DET-2 without a layout map it asks clues, one at a time, and keeps the answer for this visit', async () => {
    onLinux();
    const { unmount } = render(<App />);
    const heading = await screen.findByRole('heading', { name: /^Press / });
    expect(heading).toHaveTextContent('Press the key just right of L');
    expect(screen.getByText(/Clue 1/)).toBeVisible();
    expect(screen.getByTestId('onboard-why')).toHaveTextContent('Nothing is saved.');
    // The key it asks about is the one marked on the map.
    expect(document.querySelector('[data-code="Semicolon"] path')?.getAttribute('class')).toContain('fill-ask');
    // AltGr presses must not throw it off (Linux reports altKey false here)
    fireEvent.keyDown(window, { code: 'Digit2', key: '@', modifierAltGraph: true });
    expect(screen.getByRole('alert')).toHaveTextContent(/AltGr/);
    // On a Danish layout the key right of L types æ
    fireEvent.keyDown(window, { code: 'Semicolon', key: 'æ' });
    await answerEnter();

    expect(await keyboardName()).toHaveTextContent('Danish keyboard on Linux.');
    expect(remembered()).toMatchObject({ os: 'linux', layoutId: 'linux-dk', how: 'keys' });

    // A reload in the same visit does not ask again.
    unmount();
    const user = userEvent.setup();
    render(<App />);
    expect(await keyboardName()).toHaveTextContent('Danish keyboard on Linux.');
    expect(screen.queryByRole('heading', { name: /^Press / })).toBeNull();

    // @ on Linux Danish is AltGr + 2, named the Linux way, with where AltGr is.
    await user.type(await screen.findByRole('searchbox', { name: 'Find a symbol' }), '@');
    const steps = within(await screen.findByRole('list', { name: 'How to type @' })).getAllByRole('listitem');
    expect(steps.map((s) => s.textContent)).toEqual([expect.stringMatching(/^1Hold AltGrBottom row, just right of the space bar/), expect.stringMatching(/^2Press 2Top row/)]);
  });

  it('U-DET-2b every press on a clue gets an answer on screen, even the ones it cannot use', async () => {
    onLinux();
    render(<App />);
    await screen.findByRole('heading', { name: /^Press / });
    fireEvent.keyDown(window, { code: 'Semicolon', key: 'æ', ctrlKey: true });
    expect(screen.getByRole('alert')).toHaveTextContent('another key held');
    fireEvent.keyDown(window, { code: 'Semicolon', key: 'Process' });
    expect(screen.getByRole('alert')).toHaveTextContent('input method');
    // Said on screen, but the browser still gets to reload.
    expect(fireEvent.keyDown(window, { code: 'F5', key: 'F5' })).toBe(true);
    expect(screen.getByRole('alert')).toHaveTextContent('not the one marked on the map');
    expect(screen.getByTestId('heard')).toHaveTextContent('Heard F5');
  });

  it('U-DET-2d the clue screen never traps the keyboard: Tab moves on and Enter presses a button', async () => {
    onLinux();
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole('heading', { name: /^Press / });
    expect(fireEvent.keyDown(window, { code: 'Tab', key: 'Tab' })).toBe(true);
    expect(screen.queryByRole('alert')).toBeNull();
    // A real Tab through the page reaches the skip buttons, and Enter on one works.
    await user.tab();
    await user.tab();
    expect(screen.getByRole('button', { name: "Skip, I'll pick from a list" })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(await screen.findByRole('region', { name: 'Which map is yours?' })).toBeVisible();
  });

  it('U-DET-2e the key asked for still counts when a button has focus', async () => {
    onLinux();
    render(<App />);
    await screen.findByRole('heading', { name: /^Press / });
    const skip = screen.getByRole('button', { name: "I can't find that key" });
    skip.focus();
    fireEvent.keyDown(skip, { code: 'Semicolon', key: 'æ' });
    expect(await screen.findByRole('heading', { name: 'Which one looks like yours?' })).toBeVisible();
  });

  it('U-DET-2c says so when the page does not have the keyboard', async () => {
    onLinux();
    render(<App />);
    await screen.findByRole('heading', { name: /^Press / });
    fireEvent.blur(window);
    expect(await screen.findByText('Click anywhere on this page first, then press the key.')).toBeVisible();
    fireEvent.focus(window);
    await waitFor(() => expect(screen.queryByText(/Click anywhere/)).toBeNull());
  });

  it('U-DET-3 "Wrong map?" picks the computer and the language in plain words', async () => {
    const user = userEvent.setup();
    withLayoutMap('windows-da');
    render(<App />);
    await answerEnter();
    await keyboardName();
    await user.click(screen.getByRole('button', { name: 'Wrong map?' }));
    const chooser = await screen.findByRole('region', { name: 'Which map is yours?' });
    // The button that opened it is gone, so focus goes to the new view, not the top of the page.
    expect(within(chooser).getByRole('heading', { name: 'Which map is yours?' })).toHaveFocus();
    const computer = within(chooser).getByRole('group', { name: 'Your computer' });
    expect(within(computer).getByRole('button', { name: 'Windows' })).toHaveAttribute('aria-pressed', 'true');
    const language = within(chooser).getByRole('group', { name: 'Language printed on your keys' });
    expect(within(language).getByRole('button', { name: 'Danish' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(within(computer).getByRole('button', { name: 'Mac' }));
    // Still Danish, now the Mac version of it.
    expect(within(language).getByRole('button', { name: 'Danish' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(within(chooser).getByRole('button', { name: 'Use this map' }));
    expect(await keyboardName()).toHaveTextContent('Danish keyboard on Mac.');
    expect(remembered()).toMatchObject({ os: 'macos', layoutId: 'macos-da', how: 'you' });

    // A Danish board can have its Enter on one row; that moves a key on the map.
    await user.click(screen.getByRole('button', { name: 'Wrong map?' }));
    const enter = await screen.findByRole('group', { name: 'Your Enter key' });
    expect(within(enter).getByRole('button', { name: /Tall, two rows/ })).toHaveAttribute('aria-pressed', 'true');
    // 2 picks the wide one here too, as on the setup question
    fireEvent.keyDown(window, { code: 'Numpad2', key: '2' });
    expect(within(enter).getByRole('button', { name: /Wide, one row/ })).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: 'Use this map' }));
    expect(remembered()).toMatchObject({ layoutId: 'macos-da', wideEnter: true });
    expect(document.querySelector('[data-code="Enter"]')?.querySelector('path')?.getAttribute('d')).not.toBeNull();

    // A work keyboard with a long left Shift: no key before Z, and no Enter question then.
    await user.click(screen.getByRole('button', { name: 'Wrong map?' }));
    const left = await screen.findByRole('group', { name: 'Left of Z' });
    await user.click(within(left).getByRole('button', { name: /Long Shift, then Z/ }));
    expect(screen.queryByRole('group', { name: 'Your Enter key' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Use this map' }));
    expect(await keyboardName()).toHaveTextContent('Danish keyboard on Mac.');
    expect(remembered()).toMatchObject({ layoutId: 'macos-da', shape: 'ansi', shapeAssumed: false });
    expect(document.querySelector('[data-code="IntlBackslash"]')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Wrong map?' }));
    await user.click(await screen.findByRole('button', { name: 'English (US)' }));
    await user.click(screen.getByRole('button', { name: 'Use this map' }));
    expect(await keyboardName()).toHaveTextContent('English (US) keyboard on Mac.');
  });

  it('U-DET-4 "Skip, I\'ll pick from a list" opens the chooser on the best guess', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(await screen.findByRole('button', { name: "Skip, I'll pick from a list" }));
    const chooser = await screen.findByRole('region', { name: 'Which map is yours?' });
    expect(within(chooser).getByRole('button', { name: 'English (US)' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('U-LEARN-1 a skipped guess is switched when typing contradicts it, with undo', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(await screen.findByRole('button', { name: "Skip, I'll pick from a list" }));
    await user.click(await screen.findByRole('button', { name: 'Back' }));
    expect(await keyboardName()).toHaveTextContent('English (US) keyboard on Windows.');
    // The key right of L types æ: that is a Danish layout, whatever the browser language says.
    fireEvent.keyDown(window, { code: 'Semicolon', key: 'æ' });
    await waitFor(() => expect(screen.getByTestId('keyboard-name')).toHaveTextContent('Danish keyboard on Windows.'));
    const notice = screen.getAllByRole('status').find((s) => /matches a Danish keyboard/.test(s.textContent ?? ''));
    if (!notice) throw new Error('no notice');
    await user.click(within(notice).getByRole('button', { name: 'Undo' }));
    expect(screen.getByTestId('keyboard-name')).toHaveTextContent('English (US) keyboard on Windows.');
  });

  it('U-LEARN-2 the key only ISO boards have puts it on the map', async () => {
    withLayoutMap('windows-en');
    render(<App />);
    await keyboardName();
    expect(document.querySelector('[data-code="IntlBackslash"]')).toBeNull();
    fireEvent.keyDown(window, { code: 'IntlBackslash', key: '\\' });
    await waitFor(() => expect(document.querySelector('[data-code="IntlBackslash"]')).not.toBeNull());
  });

  it('a shape seen from a key press stays when another map is picked', async () => {
    const user = userEvent.setup();
    withLayoutMap('windows-en');
    render(<App />);
    await keyboardName();
    fireEvent.keyDown(window, { code: 'IntlBackslash', key: '\\' });
    await waitFor(() => expect(document.querySelector('[data-code="IntlBackslash"]')).not.toBeNull());
    await user.click(screen.getByRole('button', { name: 'Wrong map?' }));
    const chooser = await screen.findByRole('region', { name: 'Which map is yours?' });
    await user.click(within(within(chooser).getByRole('group', { name: 'Your computer' })).getByRole('button', { name: 'Mac' }));
    await user.click(within(chooser).getByRole('button', { name: 'Use this map' }));
    expect(await keyboardName()).toHaveTextContent('English (US) keyboard on Mac.');
    // English (US) is usually ANSI, but this keyboard showed its ISO key.
    expect(document.querySelector('[data-code="IntlBackslash"]')).not.toBeNull();
  });

  it('a kept keyboard the site no longer has is dropped instead of loading for ever', async () => {
    sessionStorage.setItem('wmk.keyboard.v1', JSON.stringify({ os: 'windows', layoutId: 'windows-gone', shape: 'iso', how: 'you' }));
    withLayoutMap('windows-da');
    render(<App />);
    await answerEnter();
    expect(await keyboardName()).toHaveTextContent('Danish keyboard on Windows.');
  });

  it('cleans up what the old profile-based versions saved', async () => {
    localStorage.setItem('wmk.profiles.v1', '{"version":1}');
    localStorage.setItem('wmk.keyboard.v1', '{}');
    withLayoutMap('windows-da');
    render(<App />);
    await answerEnter();
    await keyboardName();
    expect(localStorage.getItem('wmk.profiles.v1')).toBeNull();
    expect(localStorage.getItem('wmk.keyboard.v1')).toBeNull();
  });
});

describe('on a phone', () => {
  beforeEach(() => {
    clearDataCache();
    sessionStorage.clear();
    vi.stubGlobal('fetch', vi.fn(fixtureFetch()));
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: true, media: q, addEventListener() {}, removeEventListener() {} }));
  });
  afterEach(() => vi.unstubAllGlobals());

  it('asks nothing, never guesses a phone keyboard, and shows the two pickers', async () => {
    const user = userEvent.setup();
    render(<App />);
    const computer = await screen.findByRole('combobox', { name: 'Computer' });
    expect(computer).toHaveValue('windows');
    expect(screen.queryByRole('heading', { name: /^Press / })).toBeNull();
    await user.selectOptions(screen.getByRole('combobox', { name: 'Keyboard language' }), 'windows-da');
    await user.selectOptions(computer, 'macos');
    expect(screen.getByRole('combobox', { name: 'Keyboard language' })).toHaveValue('macos-da');
  });
});

describe('on a tablet or a landscape phone', () => {
  beforeEach(() => {
    clearDataCache();
    sessionStorage.clear();
    vi.stubGlobal('fetch', vi.fn(fixtureFetch()));
    // Wide enough for the desktop layout, but a touch screen with no mouse.
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('pointer: coarse'), media: q, addEventListener() {}, removeEventListener() {} }));
  });
  afterEach(() => vi.unstubAllGlobals());

  it('never asks for key presses it has no keyboard for, and shows the pickers', async () => {
    render(<App />);
    expect(await screen.findByRole('combobox', { name: 'Computer' })).toHaveValue('windows');
    expect(screen.queryByRole('heading', { name: /^Press / })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Which one looks like yours?' })).toBeNull();
    expect(await screen.findByRole('searchbox', { name: 'Find a symbol' })).toBeVisible();
  });
});

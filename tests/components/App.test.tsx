import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../../src/components/App';
import { clearDataCache } from '../../src/lib/data';
import { fixtureFetch } from './fixtures';

// A Danish Mac the person picked by hand earlier in this visit, so no detection runs.
const seed = () => sessionStorage.setItem('wmk.keyboard.v1', JSON.stringify({ os: 'macos', layoutId: 'macos-da', shape: 'iso', how: 'you', wideEnter: false }));
const steps = (symbol: string) => within(screen.getByRole('list', { name: `How to type ${symbol}` })).getAllByRole('listitem').map((li) => li.textContent);

describe('App', () => {
  beforeEach(() => {
    clearDataCache();
    sessionStorage.clear();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('shows @ as numbered steps that say where each key is, and marks them on the map', async () => {
    seed();
    vi.stubGlobal('fetch', vi.fn(fixtureFetch()));
    const user = userEvent.setup();
    render(<App />);
    expect(await screen.findByText('Type a symbol to find it on the map.')).toBeVisible();
    await user.type(await screen.findByRole('searchbox', { name: 'Find a symbol' }), '@');
    await screen.findByRole('list', { name: 'How to type @' });
    const [hold, press] = steps('@');
    expect(hold).toMatch(/^1Hold Option/);
    expect(hold).toMatch(/Bottom row/);
    // On a Danish Mac @ lives on the key at the end of the middle row, not on 2.
    expect(press).toMatch(/^2Press .*Middle row, far right/);
    expect(document.querySelectorAll('[data-state="mark"]')).toHaveLength(2);
    expect(screen.queryByText(/^Or:/)).toBeNull();
  });

  it('looks a word up by name and offers the other matches', async () => {
    seed();
    vi.stubGlobal('fetch', vi.fn(fixtureFetch()));
    const user = userEvent.setup();
    render(<App />);
    await user.type(await screen.findByRole('searchbox', { name: 'Find a symbol' }), 'c');
    expect(await screen.findByRole('list', { name: /^How to type / })).toBeVisible();
    await user.type(screen.getByRole('searchbox', { name: 'Find a symbol' }), 'urly');
    expect(await screen.findByRole('list', { name: 'How to type {' })).toBeVisible();
  });

  it('a dead key warns that nothing appears after the first part', async () => {
    seed();
    vi.stubGlobal('fetch', vi.fn(fixtureFetch()));
    const user = userEvent.setup();
    render(<App />);
    await user.type(await screen.findByRole('searchbox', { name: 'Find a symbol' }), 'ê');
    await screen.findByRole('list', { name: 'How to type ê' });
    expect(steps('ê').some((s) => /Nothing appears yet/.test(s ?? ''))).toBe(true);
  });

  it('a symbol no key types gets plain words and no marks', async () => {
    seed();
    vi.stubGlobal('fetch', vi.fn(fixtureFetch()));
    const user = userEvent.setup();
    render(<App />);
    await user.type(await screen.findByRole('searchbox', { name: 'Find a symbol' }), '✓');
    expect(await screen.findByText(/Your keyboard has no key for ✓/)).toBeVisible();
    expect(screen.getByRole('list', { name: 'Other ways to type ✓' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Copy ✓' })).toBeVisible();
    expect(document.querySelectorAll('[data-state="mark"]')).toHaveLength(0);
    // Copying is offered for every answer, not only the ones with no key.
    await user.clear(screen.getByRole('searchbox', { name: 'Find a symbol' }));
    await user.type(screen.getByRole('searchbox', { name: 'Find a symbol' }), '@');
    expect(await screen.findByRole('button', { name: 'Copy @' })).toBeVisible();
  });

  it('U-LOAD-1 a failed layout fetch shows an error with retry', async () => {
    seed();
    let failing = true;
    vi.stubGlobal('fetch', vi.fn(fixtureFetch((url) => failing && url.includes('/layouts/'))));
    const user = userEvent.setup();
    render(<App />);
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/could not load/i);
    failing = false;
    await user.click(within(alert).getByRole('button', { name: /retry/i }));
    expect(await screen.findByText('Type a symbol to find it on the map.')).toBeVisible();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('buttons pick a symbol you cannot type, your own letters first, and the full list is grouped', async () => {
    sessionStorage.setItem('wmk.keyboard.v1', JSON.stringify({ os: 'linux', layoutId: 'linux-dk', shape: 'iso', how: 'you', wideEnter: false }));
    vi.stubGlobal('fetch', vi.fn(fixtureFetch()));
    const user = userEvent.setup();
    render(<App />);
    const shelf = await screen.findByRole('region', { name: 'Pick a symbol' });
    const buttons = within(shelf).getAllByRole('button').map((b) => b.textContent);
    expect(buttons.slice(0, 4)).toEqual(['æ', 'ø', 'å', '@']);
    await user.click(within(shelf).getByRole('button', { name: /^\{( |$)/ }));
    expect(await screen.findByRole('list', { name: 'How to type {' })).toBeVisible();
    expect(within(shelf).getByRole('button', { name: /^\{( |$)/ })).toHaveAttribute('aria-pressed', 'true');

    await user.click(within(shelf).getByRole('button', { name: /^All \d+ symbols this keyboard can type$/ }));
    const money = await within(shelf).findByRole('group', { name: 'Money' });
    await user.click(within(money).getByRole('button', { name: /^€( |$)/ }));
    expect(await screen.findByRole('list', { name: 'How to type €' })).toBeVisible();
    // Letters only this keyboard has lead their group too
    const marked = within(shelf).getByRole('group', { name: 'Letters with marks' });
    expect(within(marked).getAllByRole('button')[0]).toHaveTextContent('æ');
  });

  it('after picking a symbol the cursor waits in a field to try it, which says when it is found', async () => {
    seed();
    vi.stubGlobal('fetch', vi.fn(fixtureFetch()));
    const user = userEvent.setup();
    render(<App />);
    const shelf = await screen.findByRole('region', { name: 'Pick a symbol' });
    await user.click(within(shelf).getByRole('button', { name: /^@( |$)/ }));
    const tryIt = await screen.findByRole('textbox', { name: 'Try it here:' });
    await waitFor(() => expect(tryIt).toHaveFocus());
    await user.keyboard('x');
    expect(screen.queryByText('Found it!')).toBeNull();
    await user.keyboard('@');
    expect(screen.getByText('Found it!')).toBeVisible();
    // A new symbol starts over
    await user.click(within(shelf).getByRole('button', { name: /^\$( |$)/ }));
    expect(screen.getByRole('textbox', { name: 'Try it here:' })).toHaveValue('');
  });

  it('typing in the search box keeps the cursor there', async () => {
    seed();
    vi.stubGlobal('fetch', vi.fn(fixtureFetch()));
    const user = userEvent.setup();
    render(<App />);
    const search = await screen.findByRole('searchbox', { name: 'Find a symbol' });
    await user.type(search, '@');
    await screen.findByRole('textbox', { name: 'Try it here:' });
    expect(search).toHaveFocus();
  });

  describe('keyboards with no key between left Shift and Z', () => {
    const danishWindows = (extra: object) =>
      sessionStorage.setItem('wmk.keyboard.v1', JSON.stringify({ os: 'windows', layoutId: 'windows-da', shape: 'iso', how: 'map', ...extra }));

    it('an assumed ISO board offers a way out when the answer needs that key', async () => {
      danishWindows({ shapeAssumed: true, wideEnter: false });
      vi.stubGlobal('fetch', vi.fn(fixtureFetch()));
      const user = userEvent.setup();
      render(<App />);
      await user.type(await screen.findByRole('searchbox', { name: 'Find a symbol' }), '<');
      await screen.findByRole('list', { name: 'How to type <' });
      await user.click(screen.getByRole('button', { name: 'Mine has none' }));
      // No key types it now, so the honest answer plus what works on Windows.
      expect(await screen.findByText('< is on the key between left Shift and Z, and your keyboard has no key there. Other ways to get it:')).toBeVisible();
      const ways = screen.getByRole('list', { name: 'Other ways to type <' });
      expect(ways).toHaveTextContent('Hold Alt, type 60 on the number pad');
      expect(ways).toHaveTextContent('PowerToys');
      expect(document.querySelector('[data-code="IntlBackslash"]')).toBeNull();
      expect(JSON.parse(sessionStorage.getItem('wmk.keyboard.v1') ?? '{}')).toMatchObject({ shape: 'ansi', shapeAssumed: false, how: 'map' });
      // And back, for someone who tapped it by mistake.
      await user.click(screen.getByRole('button', { name: 'Yes, there is' }));
      expect(await screen.findByRole('list', { name: 'How to type <' })).toBeVisible();
      expect(screen.queryByRole('button', { name: 'Mine has none' })).toBeNull();
    });

    it('does not ask once the person has said it is there', async () => {
      danishWindows({ shapeAssumed: false, wideEnter: false });
      vi.stubGlobal('fetch', vi.fn(fixtureFetch()));
      const user = userEvent.setup();
      render(<App />);
      await user.type(await screen.findByRole('searchbox', { name: 'Find a symbol' }), '<');
      await screen.findByRole('list', { name: 'How to type <' });
      expect(screen.queryByRole('button', { name: 'Mine has none' })).toBeNull();
    });

    it('Danish Linux still has < on AltGr + Shift + Z without that key', async () => {
      sessionStorage.setItem('wmk.keyboard.v1', JSON.stringify({ os: 'linux', layoutId: 'linux-dk', shape: 'ansi', how: 'you', shapeAssumed: false }));
      vi.stubGlobal('fetch', vi.fn(fixtureFetch()));
      const user = userEvent.setup();
      render(<App />);
      await user.type(await screen.findByRole('searchbox', { name: 'Find a symbol' }), '<');
      await screen.findByRole('list', { name: 'How to type <' });
      const s = steps('<');
      expect(s).toHaveLength(3);
      expect(s[2]).toMatch(/^3Press Z/);
    });
  });
});

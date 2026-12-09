import { act, render, screen } from '@testing-library/react';
import { App } from '../../src/components/App';
import { clearDataCache } from '../../src/lib/data';
import { layout } from '../helpers';
import { fixtureFetch } from './fixtures';

// Presses a key the instant an element shows up, from a MutationObserver. Its
// callback is a microtask, so it runs after React has put the element on the page
// but before React's plain effects have run. That is the moment a fast person (or
// a test that just awaited findBy) can hit, and it used to lose the key press.
function pressWhenShown(shown: () => boolean, init: KeyboardEventInit) {
  let pressed = false;
  const observer = new MutationObserver(() => {
    if (pressed || !shown()) return;
    pressed = true;
    observer.disconnect();
    window.dispatchEvent(new KeyboardEvent('keydown', init));
  });
  observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  return () => observer.disconnect();
}

function withLayoutMap(id: string) {
  const map = new Map<string, string>();
  for (const [code, entry] of Object.entries(layout(id).keys)) if (typeof entry.normal === 'string') map.set(code, entry.normal);
  Object.defineProperty(navigator, 'keyboard', { value: { getLayoutMap: () => Promise.resolve(map) }, configurable: true });
}

describe('a key pressed the moment something appears is not lost', () => {
  beforeEach(() => {
    clearDataCache();
    sessionStorage.clear();
    vi.stubGlobal('fetch', vi.fn(fixtureFetch()));
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    Reflect.deleteProperty(navigator, 'keyboard');
  });

  it('pressing 1 as the Enter question shows up answers it', async () => {
    withLayoutMap('windows-da');
    // 1 (tall Enter) ends setup; 2 would lead on to the question about the left end.
    const stop = pressWhenShown(() => [...document.querySelectorAll('h2, h3')].some((h) => h.textContent === 'Which one looks like yours?'), { code: 'Digit1', key: '1' });
    render(<App />);
    expect(await screen.findByTestId('keyboard-name')).toHaveTextContent('Danish keyboard on Windows.');
    stop();
  });

  it('the ISO key pressed as the map shows up still puts it on the map', async () => {
    withLayoutMap('windows-en');
    const stop = pressWhenShown(() => !!document.querySelector('[data-testid="keyboard-name"]'), { code: 'IntlBackslash', key: '\\' });
    render(<App />);
    await screen.findByTestId('keyboard-name');
    await act(async () => {});
    expect(document.querySelector('[data-code="IntlBackslash"]')).not.toBeNull();
    stop();
  });
});

import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../../src/components/App';
import { clearDataCache } from '../../src/lib/data';
import { fixtureFetch } from './fixtures';

// A landing page such as /keyboards/danish/at-sign/ hands the app its keyboard and symbol.
const danish = { windows: 'windows-da', macos: 'macos-da', linux: 'linux-dk' };

describe('App on a landing page', () => {
  beforeEach(() => {
    clearDataCache();
    sessionStorage.clear();
    vi.stubGlobal('fetch', vi.fn(fixtureFetch()));
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (Windows NT 10.0; Win64; x64)');
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('answers straight away on the page keyboard, for the visitor computer, without asking anything', async () => {
    render(<App page={{ q: '@', ids: danish }} />);
    const list = await screen.findByRole('list', { name: 'How to type @' });
    expect(within(list).getAllByRole('listitem')[0]).toHaveTextContent(/^1Hold AltGr/);
    expect(screen.getByTestId('keyboard-name')).toHaveTextContent('Danish keyboard on Windows.');
    expect(screen.queryByRole('heading', { name: /^Press / })).toBeNull();
  });

  it('beats a keyboard detected earlier in the visit, since that is what they searched for', async () => {
    sessionStorage.setItem('wmk.keyboard.v1', JSON.stringify({ os: 'macos', layoutId: 'macos-en', shape: 'ansi', how: 'you', wideEnter: false }));
    render(<App page={{ q: '@', ids: danish }} />);
    await screen.findByRole('list', { name: 'How to type @' });
    expect(screen.getByTestId('keyboard-name')).toHaveTextContent('Danish keyboard on Windows.');
  });

  it('falls back to a computer the page covers', async () => {
    render(<App page={{ q: '@', ids: { macos: 'macos-da' } }} />);
    await screen.findByRole('list', { name: 'How to type @' });
    expect(screen.getByTestId('keyboard-name')).toHaveTextContent('Danish keyboard on Mac.');
  });

  it('a symbol page with no keyboard still works out the visitor keyboard', async () => {
    render(<App page={{ q: '@', ids: {} }} />);
    expect(await screen.findByRole('heading', { name: /^Press / })).toBeVisible();
  });

  it('picking another map leaves the page keyboard behind', async () => {
    const user = userEvent.setup();
    render(<App page={{ q: '@', ids: danish }} />);
    await screen.findByRole('list', { name: 'How to type @' });
    await user.click(screen.getByRole('button', { name: 'Wrong map?' }));
    const chooser = await screen.findByRole('region', { name: 'Which map is yours?' });
    await user.click(within(within(chooser).getByRole('group', { name: 'Your computer' })).getByRole('button', { name: 'Mac' }));
    await user.click(within(chooser).getByRole('button', { name: 'Use this map' }));
    expect(await screen.findByTestId('keyboard-name')).toHaveTextContent('Danish keyboard on Mac.');
  });
});

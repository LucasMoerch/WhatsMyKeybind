import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../../src/components/App';
import { clearDataCache } from '../../src/lib/data';
import { fixtureFetch } from './fixtures';

const seed = () =>
  localStorage.setItem(
    'wmk.profiles.v1',
    JSON.stringify({
      version: 1,
      activeId: 'a',
      profiles: [
        { id: 'a', name: 'Wooting on Mac', os: 'macos', physicalShape: 'ansi', formFactor: 'tkl', keycapLayoutId: 'macos-en', osLayoutId: 'macos-da', modifierSwaps: {} },
      ],
    }),
  );

describe('App', () => {
  beforeEach(() => clearDataCache());
  afterEach(() => vi.unstubAllGlobals());

  it('resolves @ for the active profile', async () => {
    seed();
    vi.stubGlobal('fetch', vi.fn(fixtureFetch()));
    const user = userEvent.setup();
    render(<App />);
    await user.type(await screen.findByRole('searchbox', { name: /find a symbol/i }), '@');
    await user.click(screen.getByRole('button', { name: /COMMERCIAL AT/i }));
    const answer = await screen.findByRole('region', { name: /how to type/i });
    expect(within(answer).getAllByText(/Option/).length).toBeGreaterThan(0);
    expect(within(answer).getAllByText('\\').length).toBeGreaterThan(0);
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
    expect(await screen.findByRole('searchbox', { name: /find a symbol/i })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

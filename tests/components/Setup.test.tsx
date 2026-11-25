import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../../src/components/App';
import { clearDataCache } from '../../src/lib/data';
import { fixtureFetch } from './fixtures';

const stored = () => JSON.parse(localStorage.getItem('wmk.profiles.v1') ?? '{}');
const switcher = () => screen.getByRole('radiogroup', { name: 'Active keyboard' });

async function skipQuestions() {
  fireEvent.click(await screen.findByRole('button', { name: 'Skip and guess' }));
}

describe('zero-input setup and keyboard profiles', () => {
  beforeEach(() => {
    clearDataCache();
    vi.stubGlobal('fetch', vi.fn(fixtureFetch()));
  });
  afterEach(() => vi.unstubAllGlobals());

  it('U-PROF-0 a first visit asks one quick question at a time and sets up this computer', async () => {
    const user = userEvent.setup();
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Which computer is this?' })).toBeVisible();
    // Nothing is saved until the questions are answered
    expect(stored().profiles ?? []).toHaveLength(0);
    await user.click(within(screen.getByRole('group', { name: 'Operating system' })).getByRole('button', { name: /Linux/ }));

    // One key press: on a Danish layout the key right of L types æ
    expect(await screen.findByRole('heading', { name: /^Press / })).toBeVisible();
    fireEvent.keyDown(window, { code: 'Semicolon', key: 'æ' });

    expect(await screen.findByRole('heading', { name: 'Is there a key between left Shift and Z?' })).toBeVisible();
    expect(screen.getByTestId('onboard-layout')).toHaveTextContent('Danish');
    await user.click(within(screen.getByRole('group', { name: 'Physical shape' })).getByRole('button', { name: /^Yes/ }));

    expect(await within(switcher()).findByRole('radio', { name: 'This computer' })).toBeChecked();
    expect(stored().profiles).toEqual([expect.objectContaining({ os: 'linux', osLayoutId: 'linux-dk', keycapLayoutId: 'linux-dk', physicalShape: 'iso' })]);
    expect(screen.getByTestId('layout-status')).toHaveTextContent(/from your answers/i);
  });

  it('U-PROF-3 regression: an old silent US guess is asked again, and Linux Danish @ becomes AltGr + 2', async () => {
    const user = userEvent.setup();
    const old = { id: 'p1', name: 'This computer', os: 'linux', osLayoutId: 'linux-us', keycapLayoutId: 'linux-us', physicalShape: 'ansi', formFactor: 'tkl', modifierSwaps: {} };
    localStorage.setItem('wmk.profiles.v1', JSON.stringify({ version: 1, activeId: 'p1', profiles: [old] }));
    render(<App />);
    await user.click(within(await screen.findByRole('group', { name: 'Operating system' })).getByRole('button', { name: /Linux/ }));
    await screen.findByRole('heading', { name: /^Press / });
    // AltGr presses must not throw the guess off (Linux reports altKey false here)
    fireEvent.keyDown(window, { code: 'Digit2', key: '@', modifierAltGraph: true });
    expect(screen.getByRole('alert')).toHaveTextContent(/AltGr/);
    fireEvent.keyDown(window, { code: 'Semicolon', key: 'æ' });
    await user.click(within(await screen.findByRole('group', { name: 'Physical shape' })).getByRole('button', { name: /^Yes/ }));
    expect(stored().profiles).toEqual([expect.objectContaining({ id: 'p1', osLayoutId: 'linux-dk' })]);

    await user.type(await screen.findByRole('searchbox', { name: 'Find a symbol' }), 'snabel');
    await user.click(within(screen.getByRole('list', { name: 'Search results' })).getByRole('button', { name: /COMMERCIAL AT/ }));
    const best = within(await screen.findByRole('region', { name: /how to type/i })).getAllByRole('listitem')[0];
    if (!best) throw new Error('no answer');
    expect(Array.from(best.querySelectorAll('kbd')).map((k) => k.textContent)).toEqual(['AltGr', '2']);
  });

  it('U-PROF-1 adding a keyboard takes a name and a few taps, and makes it active', async () => {
    const user = userEvent.setup();
    render(<App />);
    await skipQuestions();
    await within(await screen.findByRole('radiogroup', { name: 'Active keyboard' })).findByRole('radio', { name: 'This computer' });
    await user.click(screen.getByRole('button', { name: /add keyboard/i }));
    const form = await screen.findByRole('form', { name: 'Keyboard profile' });
    await user.clear(within(form).getByLabelText('Name'));
    await user.type(within(form).getByLabelText('Name'), 'Wooting 60HE US ANSI');
    await user.click(within(form).getByRole('radio', { name: 'macOS' }));
    await user.selectOptions(within(form).getByLabelText('OS input source'), 'macos-da');
    await user.click(within(form).getByRole('radio', { name: 'No (ANSI)' }));
    await user.click(within(form).getByRole('radio', { name: 'No (60%)' }));
    await user.click(within(form).getByLabelText(/printed keys match/i));
    await user.selectOptions(within(form).getByLabelText('Printed keycaps'), 'macos-en');
    await user.click(within(form).getByRole('button', { name: 'Add keyboard' }));

    expect(within(switcher()).getByRole('radio', { name: 'Wooting 60HE US ANSI' })).toBeChecked();
    const p = stored().profiles.find((x: { name: string }) => x.name === 'Wooting 60HE US ANSI');
    expect(p).toMatchObject({ os: 'macos', osLayoutId: 'macos-da', keycapLayoutId: 'macos-en', physicalShape: 'ansi', formFactor: '60' });

    await user.click(within(switcher()).getByRole('radio', { name: 'This computer' }));
    expect(stored().activeId).not.toBe(p.id);
  });

  it('U-PROF-2 adjust, duplicate and delete', async () => {
    const user = userEvent.setup();
    render(<App />);
    await skipQuestions();
    await within(await screen.findByRole('radiogroup', { name: 'Active keyboard' })).findByRole('radio', { name: 'This computer' });
    await user.click(screen.getByRole('button', { name: /adjust this computer/i }));
    let form = await screen.findByRole('form', { name: 'Keyboard profile' });
    // edits apply immediately, no save button
    await user.click(within(form).getByRole('radio', { name: 'Yes (ISO)' }));
    expect(stored().profiles[0].physicalShape).toBe('iso');
    await user.click(within(form).getByRole('button', { name: 'Duplicate' }));
    expect(within(switcher()).getAllByRole('radio').map((r) => r.textContent)).toEqual(['This computer', 'This computer (copy)']);

    await user.click(screen.getByRole('button', { name: /adjust this computer \(copy\)/i }));
    form = await screen.findByRole('form', { name: 'Keyboard profile' });
    await user.click(within(form).getByRole('button', { name: 'Delete' }));
    await user.click(within(form).getByRole('button', { name: 'Confirm delete' }));
    expect(within(switcher()).getAllByRole('radio').map((r) => r.textContent)).toEqual(['This computer']);
  });

  it('U-LEARN-1 switches the guessed layout when typing contradicts it, with undo', async () => {
    const user = userEvent.setup();
    render(<App />);
    await skipQuestions();
    await within(await screen.findByRole('radiogroup', { name: 'Active keyboard' })).findByRole('radio', { name: 'This computer' });
    expect(stored().profiles[0].osLayoutId).toBe('windows-en');
    // The key right of L types æ: that is a Danish layout, whatever the browser language says.
    fireEvent.keyDown(window, { code: 'Semicolon', key: 'æ' });
    await waitFor(() => expect(stored().profiles[0].osLayoutId).toBe('windows-da'));
    const notice = screen.getAllByRole('status').find((s) => /matches Danish/.test(s.textContent ?? ''));
    if (!notice) throw new Error('no notice');
    expect(notice).toHaveTextContent(/matches Danish/);
    await user.click(within(notice).getByRole('button', { name: 'Undo' }));
    expect(stored().profiles[0].osLayoutId).toBe('windows-en');
  });

  it('U-LEARN-2 learns ISO from a key only ISO boards have', async () => {
    render(<App />);
    await skipQuestions();
    await within(await screen.findByRole('radiogroup', { name: 'Active keyboard' })).findByRole('radio', { name: 'This computer' });
    fireEvent.keyDown(window, { code: 'IntlBackslash', key: '<' });
    await waitFor(() => expect(stored().profiles[0].physicalShape).toBe('iso'));
  });
});

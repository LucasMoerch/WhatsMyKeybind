import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../../src/components/App';
import { clearDataCache } from '../../src/lib/data';
import { fixtureFetch } from './fixtures';

const stored = () => JSON.parse(localStorage.getItem('wmk.profiles.v1') ?? '{}');
const switcher = () => screen.getByRole('radiogroup', { name: 'Active keyboard' });

describe('zero-input setup and keyboard profiles', () => {
  beforeEach(() => {
    clearDataCache();
    vi.stubGlobal('fetch', vi.fn(fixtureFetch()));
  });
  afterEach(() => vi.unstubAllGlobals());

  it('U-PROF-0 a first visit creates a profile for this computer without asking anything', async () => {
    render(<App />);
    expect(await within(await screen.findByRole('radiogroup', { name: 'Active keyboard' })).findByRole('radio', { name: 'This computer' })).toBeChecked();
    expect(stored().profiles).toHaveLength(1);
    expect(screen.getByTestId('layout-status')).toHaveTextContent(/guessed/i);
  });

  it('U-PROF-1 adding a keyboard takes a name and a few taps, and makes it active', async () => {
    const user = userEvent.setup();
    render(<App />);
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
    await within(await screen.findByRole('radiogroup', { name: 'Active keyboard' })).findByRole('radio', { name: 'This computer' });
    fireEvent.keyDown(window, { code: 'IntlBackslash', key: '<' });
    await waitFor(() => expect(stored().profiles[0].physicalShape).toBe('iso'));
  });
});

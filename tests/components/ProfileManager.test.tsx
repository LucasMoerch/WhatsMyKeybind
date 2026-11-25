import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ProfileManager } from '../../src/components/ProfileManager';
import { useProfiles } from '../../src/components/useProfiles';
import { layoutsIndex } from './fixtures';

function Harness() {
  const profiles = useProfiles(localStorage);
  return <ProfileManager layouts={layoutsIndex} {...profiles} />;
}

describe('ProfileManager', () => {
  it('U-PROF-1 creating a profile adds it to the switcher and makes it active', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole('button', { name: /new profile/i }));
    const form = screen.getByRole('form', { name: /keyboard profile/i });
    await user.clear(within(form).getByLabelText(/^name/i));
    await user.type(within(form).getByLabelText(/^name/i), 'Wooting 60HE US ANSI');
    await user.selectOptions(within(form).getByLabelText(/operating system/i), 'macos');
    await user.selectOptions(within(form).getByLabelText(/os input source/i), 'macos-da');
    await user.selectOptions(within(form).getByLabelText(/printed keycaps/i), 'macos-en');
    await user.selectOptions(within(form).getByLabelText(/physical shape/i), 'ansi');
    await user.selectOptions(within(form).getByLabelText(/size/i), '60');
    await user.click(within(form).getByRole('button', { name: /save/i }));

    const switcher = screen.getByLabelText(/active keyboard/i);
    expect(within(switcher).getByRole('option', { name: 'Wooting 60HE US ANSI' })).toBeInTheDocument();
    expect((switcher as HTMLSelectElement).selectedOptions[0]?.textContent).toBe('Wooting 60HE US ANSI');
    expect(JSON.parse(localStorage.getItem('wmk.profiles.v1') ?? '{}').profiles).toHaveLength(1);
  });

  it('U-PROF-2 duplicate and delete work', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole('button', { name: /new profile/i }));
    const form = screen.getByRole('form', { name: /keyboard profile/i });
    await user.clear(within(form).getByLabelText(/^name/i));
    await user.type(within(form).getByLabelText(/^name/i), 'MacBook');
    await user.click(within(form).getByRole('button', { name: /save/i }));

    await user.click(screen.getByRole('button', { name: /duplicate/i }));
    const switcher = screen.getByLabelText(/active keyboard/i);
    expect(within(switcher).getAllByRole('option').map((o) => o.textContent)).toEqual(['MacBook', 'MacBook (copy)']);

    await user.click(screen.getByRole('button', { name: /delete/i }));
    await user.click(screen.getByRole('button', { name: /confirm delete/i }));
    expect(within(screen.getByLabelText(/active keyboard/i)).getAllByRole('option').map((o) => o.textContent)).toEqual(['MacBook']);
  });

  it('switching the active profile updates storage', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    for (const name of ['One', 'Two']) {
      await user.click(screen.getByRole('button', { name: /new profile/i }));
      const form = screen.getByRole('form', { name: /keyboard profile/i });
      await user.clear(within(form).getByLabelText(/^name/i));
      await user.type(within(form).getByLabelText(/^name/i), name);
      await user.click(within(form).getByRole('button', { name: /save/i }));
    }
    await user.selectOptions(screen.getByLabelText(/active keyboard/i), 'One');
    const stored = JSON.parse(localStorage.getItem('wmk.profiles.v1') ?? '{}');
    expect(stored.profiles.find((p: { id: string }) => p.id === stored.activeId).name).toBe('One');
  });
});

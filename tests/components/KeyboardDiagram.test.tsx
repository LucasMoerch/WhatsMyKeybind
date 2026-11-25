import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { KeyboardDiagram, type DiagramHighlight } from '../../src/components/KeyboardDiagram';
import type { BoardConfig } from '../../src/domain/geometry';
import { layout } from '../helpers';

function Harness({ highlight = {} }: { highlight?: DiagramHighlight }) {
  const [board, setBoard] = useState<BoardConfig>({ os: 'macos', shape: 'ansi', formFactor: 'tkl' });
  return (
    <KeyboardDiagram
      board={board}
      onBoardChange={setBoard}
      keycapLayout={layout('macos-en')}
      osLayout={layout('macos-da')}
      layer="normal"
      highlight={highlight}
    />
  );
}

const key = (code: string) => document.querySelector(`[data-code="${code}"]`);

describe('KeyboardDiagram', () => {
  it('U-DIAG-1 switches shape and size and shows both labels', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    expect(key('IntlBackslash')).toBeNull();
    expect(key('F1')).not.toBeNull();
    await user.click(screen.getByRole('radio', { name: 'ISO' }));
    expect(key('IntlBackslash')).not.toBeNull();
    await user.click(screen.getByRole('radio', { name: 'JIS' }));
    expect(key('IntlRo')).not.toBeNull();
    await user.click(screen.getByRole('radio', { name: '60%' }));
    expect(key('F1')).toBeNull();
    await user.click(screen.getByRole('radio', { name: 'ANSI' }));
    await user.click(screen.getByRole('radio', { name: 'TKL' }));
    // Dual labels: the printed US legend and the Danish output on the same key
    const bracket = key('BracketLeft');
    expect(bracket?.querySelector('[data-label="keycap"]')?.textContent).toBe('[');
    expect(bracket?.querySelector('[data-label="os"]')?.textContent).toBe('å');
  });

  it('U-DIAG-2 highlights target, modifiers and numbered dead-key steps', () => {
    render(<Harness highlight={{ target: 'Backslash', modifiers: ['AltLeft'], steps: [{ code: 'BracketRight', n: 1 }, { code: 'KeyU', n: 2 }] }} />);
    expect(key('Backslash')?.getAttribute('data-state')).toBe('target');
    expect(key('AltLeft')?.getAttribute('data-state')).toBe('modifier');
    expect(key('BracketRight')?.querySelector('[data-step]')?.textContent).toBe('1');
    expect(key('KeyU')?.querySelector('[data-step]')?.textContent).toBe('2');
  });

  it('shows pressed keys', () => {
    render(<Harness highlight={{ pressed: ['KeyQ'] }} />);
    expect(key('KeyQ')?.getAttribute('data-state')).toBe('pressed');
  });
});

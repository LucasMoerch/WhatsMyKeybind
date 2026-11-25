import { fireEvent, render, screen } from '@testing-library/react';
import { KeyReadout } from '../../src/components/KeyReadout';
import { useKeyTracker } from '../../src/components/useKeyTracker';

function Harness() {
  const { pressed, last } = useKeyTracker();
  return (
    <>
      <output data-testid="pressed">{pressed.join(',')}</output>
      <KeyReadout last={last} />
    </>
  );
}

describe('live keystroke tester', () => {
  it('U-TEST-1 shows code, key, location and modifiers for any key on the page and clears on keyup', () => {
    render(<Harness />);
    fireEvent.keyDown(window, { code: 'AltRight', key: 'AltGraph', location: 2, altKey: true });
    fireEvent.keyDown(window, { code: 'Digit2', key: '@', location: 0, altKey: true });
    expect(screen.getByTestId('tester-code')).toHaveTextContent('Digit2');
    expect(screen.getByTestId('tester-key')).toHaveTextContent('@');
    expect(screen.getByTestId('tester-location')).toHaveTextContent('0');
    expect(screen.getByTestId('tester-modifiers')).toHaveTextContent('Alt');
    expect(screen.getByTestId('pressed')).toHaveTextContent('AltRight,Digit2');
    fireEvent.keyUp(window, { code: 'Digit2', key: '@' });
    expect(screen.getByTestId('pressed')).toHaveTextContent(/^AltRight$/);
  });
});

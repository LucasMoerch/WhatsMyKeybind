import { fireEvent, render, screen } from '@testing-library/react';
import { KeystrokeTester } from '../../src/components/KeystrokeTester';

describe('KeystrokeTester', () => {
  it('U-TEST-1 shows code, key, location and modifiers from keydown and clears on keyup', () => {
    const onPressed = vi.fn();
    render(<KeystrokeTester onPressedChange={onPressed} />);
    const area = screen.getByRole('textbox', { name: /keystroke tester/i });
    fireEvent.keyDown(area, { code: 'AltRight', key: 'AltGraph', location: 2, altKey: true });
    fireEvent.keyDown(area, { code: 'Digit2', key: '@', location: 0, altKey: true });
    expect(screen.getByTestId('tester-code')).toHaveTextContent('Digit2');
    expect(screen.getByTestId('tester-key')).toHaveTextContent('@');
    expect(screen.getByTestId('tester-location')).toHaveTextContent('0');
    expect(screen.getByTestId('tester-modifiers')).toHaveTextContent('Alt');
    expect(onPressed).toHaveBeenLastCalledWith(['AltRight', 'Digit2']);
    fireEvent.keyUp(area, { code: 'Digit2', key: '@' });
    expect(onPressed).toHaveBeenLastCalledWith(['AltRight']);
  });
});

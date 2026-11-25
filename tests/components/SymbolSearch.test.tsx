import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SymbolSearch } from '../../src/components/SymbolSearch';
import { symbolsIndex } from './fixtures';

describe('SymbolSearch', () => {
  it('U-SEARCH-1 typing an alias shows the symbol and selecting it reports it', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(<SymbolSearch index={symbolsIndex} onSelect={onSelect} />);
    await user.type(screen.getByRole('searchbox', { name: /find a symbol/i }), 'snabel');
    const option = screen.getByRole('button', { name: /COMMERCIAL AT/i });
    expect(option).toHaveTextContent('@');
    await user.click(option);
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ c: '@' }));
  });

  it('Enter picks the first result', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(<SymbolSearch index={symbolsIndex} onSelect={onSelect} />);
    await user.type(screen.getByRole('searchbox', { name: /find a symbol/i }), '{{}{Enter}');
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ c: '{' }));
  });
});

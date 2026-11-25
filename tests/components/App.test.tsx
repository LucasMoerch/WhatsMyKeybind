import { render, screen } from '@testing-library/react';
import { App } from '../../src/components/App';

it('renders the app title', () => {
  render(<App />);
  expect(screen.getByRole('heading', { name: 'WhatsMyKeybind' })).toBeInTheDocument();
});

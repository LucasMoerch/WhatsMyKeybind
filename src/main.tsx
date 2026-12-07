import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { App, type PageSeed } from './components/App';

// Prerendered landing pages say which keyboard and symbol they are about.
function readSeed(): PageSeed | undefined {
  const el = document.getElementById('wmk-page');
  if (!el?.textContent) return undefined;
  try {
    const v = JSON.parse(el.textContent) as Partial<PageSeed>;
    return typeof v.q === 'string' && v.ids && typeof v.ids === 'object' ? { q: v.q, ids: v.ids } : undefined;
  } catch {
    return undefined;
  }
}

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');
createRoot(root).render(
  <StrictMode>
    <App page={readSeed()} />
  </StrictMode>,
);

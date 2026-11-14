import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import './index.css';
import { App } from './App.tsx';
import { initStore } from './storage/store.ts';

// Load saved data (or build the seed cases) and then draw the app.
// HashRouter keeps the page address after a "#", so any static host can serve the app.
void initStore();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HashRouter>
      <App />
    </HashRouter>
  </StrictMode>,
);

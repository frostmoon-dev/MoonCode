import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/atkinson-hyperlegible-next';
import '@fontsource/instrument-serif/400.css';
import '@fontsource-variable/source-serif-4';
import '@fontsource-variable/jetbrains-mono';
import { monaco } from './monaco/setup';
import './index.css';
import { useStore } from './store';
import { applyTheme } from './themes/applyTheme';
import { App } from './App';

// Define and apply the persisted theme before any editor mounts.
applyTheme(useStore.getState().flair);
// Monaco measures glyphs on first render; re-measure once web fonts arrive.
void document.fonts.ready.then(() => monaco.editor.remeasureFonts());

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

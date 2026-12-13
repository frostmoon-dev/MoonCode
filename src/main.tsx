import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
// Nightshade fonts (self-hosted): Source Sans 3 (UI), Instrument Serif (headings),
// Newsreader (reading text), Courier Prime (code and numbers).
import '@fontsource/source-sans-3/400.css';
import '@fontsource/source-sans-3/400-italic.css';
import '@fontsource/source-sans-3/500.css';
import '@fontsource/source-sans-3/600.css';
import '@fontsource/source-sans-3/700.css';
import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import '@fontsource/newsreader/400.css';
import '@fontsource/newsreader/400-italic.css';
import '@fontsource/newsreader/500.css';
import '@fontsource/newsreader/600.css';
import '@fontsource/courier-prime/400.css';
import '@fontsource/courier-prime/700.css';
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

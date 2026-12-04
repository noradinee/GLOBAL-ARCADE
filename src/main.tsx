import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

/**
 * Render immediately from the bundled starter catalog so FCP/LCP stay fast;
 * `gameService` refreshes the live server catalog in the background on idle
 * (or on demand when a route needs a game outside the starter slice).
 */
ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

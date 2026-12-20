import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { attemptStaleChunkReload } from './core/chunkRecovery';
import './index.css';

// Automatically recover once if Vite fails to preload a stale hashed chunk after a web deploy
window.addEventListener('vite:preloadError', (event) => {
  if (attemptStaleChunkReload()) {
    event.preventDefault();
  }
});

// Register Service Worker for Web/PWA offline support + update prompt (skip in Electron file://)
if ('serviceWorker' in navigator && window.location.protocol.startsWith('http') && !window.orbitDesktop?.isElectron) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./sw.js')
      .then((registration) => {
        const notifyUpdate = (worker: ServiceWorker | null) => {
          if (!worker) return;
          window.dispatchEvent(new CustomEvent('orbit:sw-update-ready', { detail: { worker } }));
        };
        if (registration.waiting) {
          notifyUpdate(registration.waiting);
        }
        registration.addEventListener('updatefound', () => {
          const next = registration.installing;
          if (!next) return;
          next.addEventListener('statechange', () => {
            if (next.state === 'installed' && navigator.serviceWorker.controller) {
              notifyUpdate(next);
            }
          });
        });
      })
      .catch((err) => {
        console.warn('SW registration skipped:', err);
      });
  });
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

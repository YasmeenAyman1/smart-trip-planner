import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.jsx';

// Start Mock Service Worker first so the very first sync request is intercepted.
// If the worker cannot start (e.g. no service-worker support) the app still renders;
// sync calls then fail like a network error and mutations are queued offline.
async function enableMocking() {
  try {
    const { worker } = await import('./mocks/browser.js');
    await worker.start({
      onUnhandledRequest: 'bypass',
      quiet: true,
      serviceWorker: { url: `${import.meta.env.BASE_URL}mockServiceWorker.js` },
    });
  } catch (error) {
    // eslint-disable-next-line no-console
    console.warn('MSW failed to start; running without the mock API.', error);
  }
}

enableMocking().finally(() => {
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
});

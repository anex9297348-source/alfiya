import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';

// Disable service worker in dev and clean up any stale registrations on reload
if ('serviceWorker' in navigator) {
  if (import.meta.env.DEV) {
    navigator.serviceWorker
      .getRegistrations()
      .then((registrations) => {
        for (const registration of registrations) {
          void registration.unregister();
        }
      })
      .catch(() => {});
  } else {
    void import('virtual:pwa-register')
      .then(({ registerSW }) => {
        registerSW({ immediate: true });
      })
      .catch(() => {});
  }
}

createRoot(document.getElementById('root')!).render(<App />);

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/base.css';
import './styles/components.css';
import './styles/screens.css';

// Service Worker für Offline-Betrieb (nur in der installierten Web-App)
if (import.meta.env.PROD && 'serviceWorker' in navigator && !('Capacitor' in window)) {
  import('virtual:pwa-register').then(({ registerSW }) => registerSW({ immediate: true }));
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);

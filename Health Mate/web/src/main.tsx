import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './i18n';
import './lib/firebase';
import './styles/index.css';
import App from './App';

if (typeof window !== 'undefined' && 'serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('/sw.js').catch(() => undefined);
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

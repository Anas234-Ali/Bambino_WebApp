import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { initializeBambinoStorage } from './utils/resetLocalData.js';
import App from './App.jsx';
import './styles/index.css';

// Preserve valid customer/admin data and safely back up malformed legacy values.
initializeBambinoStorage();

// Register lightweight service worker for PWA / limited offline caching
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
);

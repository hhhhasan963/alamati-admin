import React from 'react';
import { createRoot } from 'react-dom/client';
import './styles/base.css';
import './lib/backStack.js';
import App from './App.jsx';
import { SettingsProvider } from './lib/settings.js';
import { ToastProvider } from './components/ui.jsx';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <SettingsProvider>
      <ToastProvider>
        <App />
      </ToastProvider>
    </SettingsProvider>
  </React.StrictMode>
);

// تسجيل الـservice worker للتثبيت كتطبيق (PWA). لا يُسجَّل داخل غلاف أندرويد (Capacitor) ولا أثناء التطوير.
if ('serviceWorker' in navigator && import.meta.env.PROD && !window.Capacitor?.isNativePlatform?.()) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}

import { createRoot } from 'react-dom/client';
import App from './App';
import './styles.css';
import { Capacitor } from '@capacitor/core';
try { navigator.storage?.persist?.(); } catch { /* ignore */ }
createRoot(document.getElementById('root')!).render(<App />);

// Web version only (not inside the Android app): enable offline use
if ('serviceWorker' in navigator && !Capacitor.isNativePlatform()) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(reg => {
      const urls = [location.href, ...performance.getEntriesByType('resource').map(r => r.name)].filter(u => u.startsWith(location.origin));
      reg.active?.postMessage({ urls });
    }).catch(() => {});
  });
}

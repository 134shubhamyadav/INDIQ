import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Guard against benign Chromium ResizeObserver loop notifications emitted by third-party
// canvas/chart observers (MapLibre GL, Recharts) during simultaneous layout transitions.
if (typeof window !== 'undefined') {
  window.addEventListener(
    'error',
    (event) => {
      const msg = event.message || '';
      if (
        msg === 'ResizeObserver loop completed with undelivered notifications.' ||
        msg === 'ResizeObserver loop limit exceeded'
      ) {
        event.stopImmediatePropagation();
        event.preventDefault();
      }
    },
    true
  );
}

createRoot(document.getElementById('root')!).render(<App />);

import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles.css';
import './fonts.css'; // after styles.css, so these fonts win

// Hides the right-click menu on the live site. Typing boxes keep it, so people can still paste.
if (import.meta.env.PROD) {
  document.addEventListener('contextmenu', e => {
    if (!e.target.closest?.('input, textarea')) e.preventDefault();
  });
}

createRoot(document.getElementById('root')).render(<App />);
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import pickMusic from './ownMusic.js';
import './MusicBar.css';

const KEY = 'av-music-choice'; // 'play', 'own' or 'no'
const read = key => { try { return localStorage.getItem(key); } catch { return null; } };
const save = value => { try { localStorage.setItem(KEY, value); } catch { /* storage blocked */ } };

// Stops music the visitor turned off from restarting when the hero is drawn again.
let resumed = false;

// A small, optional music question. It never blocks the page.
export default function MoodGate() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    // Visitors who once chose never to be asked stay silent.
    if (read('av-mood-off') === '1') {
      const timer = setTimeout(() => window.dispatchEvent(new CustomEvent('av-effects', { detail: false })), 0);
      return () => clearTimeout(timer);
    }
    const choice = read(KEY);
    if (!choice) {
      const timer = setTimeout(() => setShow(true), 1500);
      return () => clearTimeout(timer);
    }
    if (choice !== 'play' || resumed) return;
    // Browsers need a tap before sound, so returning listeners start on their first one.
    const start = e => {
      document.removeEventListener('click', start, true);
      resumed = true;
      if (!e.target.closest('button.music, button.music-own')) window.dispatchEvent(new Event('av-play'));
    };
    document.addEventListener('click', start, true);
    return () => document.removeEventListener('click', start, true);
  }, []);

  const finish = choice => { resumed = true; save(choice); setShow(false); };
  const play = () => {
    window.dispatchEvent(new CustomEvent('av-effects', { detail: true }));
    window.dispatchEvent(new Event('av-play'));
    finish('play');
  };

  if (!show) return null;
  return createPortal(
    <div className="music-bar" role="region" aria-label="Music">
      <p>Want music while you browse?</p>
      <div>
        <button type="button" className="music-bar-play" onClick={play}>Play</button>
        <button type="button" onClick={() => pickMusic(() => finish('own'))}>Use mine</button>
        <button type="button" onClick={() => finish('no')}>No thanks</button>
      </div>
    </div>,
    document.body
  );
}
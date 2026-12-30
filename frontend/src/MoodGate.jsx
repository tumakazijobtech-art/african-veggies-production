import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import './MoodGate.css';

const MOODS = [['happy', '😊 Happy'], ['okay', '🙂 Okay'], ['sad', '😔 Sad']];
const WELCOME = {
  happy: 'Love that. Keep the good day going with some veggies.',
  okay: 'Okay is fine. Your chapo could still use some greens.',
  sad: 'Sorry it\u2019s a heavy one. Here\u2019s some music while you look around.',
};
const QUIET_SAD = 'Sorry it\u2019s a heavy one. Take your time and look around.';
let answered = false; // ask once each time the site is loaded
const HIDE_KEY = 'av-mood-off'; // set when the visitor chooses never to be asked again
const hidden = () => { try { return localStorage.getItem(HIDE_KEY) === '1'; } catch { return false; } };
const silence = () => {
  window.dispatchEvent(new CustomEvent('av-effects', { detail: false }));
  window.dispatchEvent(new CustomEvent('av-mood', { detail: 'silent' }));
};

export default function MoodGate({ onOrder }) {
  const [open, setOpen] = useState(() => !answered && !hidden());
  const [message, setMessage] = useState('');
  const [mood, setMood] = useState(null); // set once the first question is answered

  // Keeps the site silent on later visits. The delay lets the listeners start first.
  useEffect(() => {
    if (!hidden()) return;
    const timer = setTimeout(silence, 0);
    return () => clearTimeout(timer);
  }, []);

  if (!open) {
    if (!message) return null;
    // Stays on screen until they choose what to do next.
    return createPortal(
      <div className="mood-welcome" role="dialog" aria-modal="true" aria-labelledby="welcome-text">
        <div className="mood-welcome-card">
          <p id="welcome-text">{message}</p>
          <button type="button" className="mood-order" autoFocus onClick={e => { setMessage(''); window.dispatchEvent(new Event('av-collapse-hero')); onOrder?.(e); }}>Pre-order greens →</button>
          <button type="button" className="mood-browse" onClick={() => setMessage('')}>Look around first</button>
        </div>
      </div>,
      document.body
    );
  }

  // sound is 'playful' or 'silent'
  const finish = (picked, sound) => {
    answered = true;
    const silent = sound === 'silent';
    // Sent during the click, so the browser allows sound to start.
    window.dispatchEvent(new CustomEvent('av-effects', { detail: !silent }));
    window.dispatchEvent(new CustomEvent('av-mood', { detail: silent ? 'silent' : picked }));
    setMessage((silent && picked === 'sad' ? QUIET_SAD : WELCOME[picked]) ?? '');
    setOpen(false);
  };

  const neverAgain = () => {
    answered = true;
    try { localStorage.setItem(HIDE_KEY, '1'); } catch { /* storage blocked */ }
    silence();
    setOpen(false);
  };

  return createPortal(
    <div className="mood-gate" role="dialog" aria-modal="true" aria-labelledby="mood-title">
      <div className="mood-card">
        <h2 id="mood-title">{mood ? 'Comrade, how should the site sound?' : 'How are you feeling today?'}</h2>
        {/* The key makes React draw fresh buttons, so focus moves to the new question. */}
        <div className="mood-options" key={mood ? 'sound' : 'mood'}>
          {mood ? (
            <>
              <button type="button" autoFocus onClick={() => finish(mood, 'playful')}>🎉 Playful</button>
              <button type="button" onClick={() => finish(mood, 'silent')}>🤫 Silent</button>
            </>
          ) : MOODS.map(([id, text], i) => (
            <button type="button" key={id} autoFocus={i === 0} onClick={() => setMood(id)}>{text}</button>
          ))}
        </div>
        {!mood && <button type="button" className="mood-skip" onClick={() => finish('skip', 'playful')}>Skip</button>}
        <button type="button" className="mood-never" onClick={neverAgain}>Never show this again</button>
      </div>
    </div>,
    document.body
  );
}
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import mountMusic from './music.js';
import { isOrdering } from './order.js';
import './SoundControls.css';

// Sounds are made in the browser, so there are no audio files to download.
let context;
function tone(freq, at = 0, length = 0.12, volume = 0.07) {
  const t = context.currentTime + at, o = context.createOscillator(), g = context.createGain();
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(volume, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  o.connect(g).connect(context.destination);
  o.start(t); o.stop(t + length);
}
const SOUNDS = {
  tap: () => tone(520, 0, 0.07, 0.035),
  add: () => { tone(587); tone(880, 0.06); },
  remove: () => { tone(440); tone(330, 0.06); },
  select: () => { tone(659, 0, 0.15); tone(988, 0.08, 0.2); },
  flip: () => { tone(392, 0, 0.1); tone(523, 0.07, 0.1); tone(784, 0.14, 0.18); }
};
function play(name) {
  try { context ||= new AudioContext(); context.resume(); SOUNDS[name](); } catch { /* no audio on this device */ }
}
const readMuted = () => { try { return localStorage.getItem('av-muted') === '1'; } catch { return false; } };

// A short order reminder, shown once per visit after the music has played a while.
function MusicNudge() {
  const [playing, setPlaying] = useState(() => document.documentElement.dataset.music === 'on');
  const [show, setShow] = useState(false);
  const done = useRef(false);

  useEffect(() => {
    const root = document.documentElement;
    const watch = new MutationObserver(() => setPlaying(root.dataset.music === 'on'));
    watch.observe(root, { attributes: true, attributeFilter: ['data-music'] });
    return () => watch.disconnect();
  }, []);

  useEffect(() => {
    if (!playing) { setShow(false); return; }
    const timer = setTimeout(() => { if (!done.current && !isOrdering()) setShow(true); }, 6000);
    return () => clearTimeout(timer);
  }, [playing]);

  const close = () => { done.current = true; setShow(false); };
  const order = () => {
    close();
    location.hash = 'order';
    // Waits for the order page before moving to the vegetables.
    setTimeout(() => window.dispatchEvent(new Event('av-collapse-hero')), 50);
  };

  if (!show) return null;
  return createPortal(
    <div className="music-nudge" role="status">
      <span>Enjoying the tune?</span>
      <button type="button" className="music-nudge-order" onClick={order}>Pre-order greens</button>
      <button type="button" className="music-nudge-close" onClick={close} aria-label="Dismiss">
        <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
      </button>
    </div>,
    document.body
  );
}

export default function SoundControls() {
  const [muted, setMuted] = useState(readMuted);
  const music = useRef(null);

  useEffect(() => mountMusic(music.current), []);

  // The Playful or Silent answer from MoodGate.jsx.
  useEffect(() => {
    const onChoice = e => setMuted(!e.detail);
    window.addEventListener('av-effects', onChoice);
    return () => window.removeEventListener('av-effects', onChoice);
  }, []);

  useEffect(() => {
    try { localStorage.setItem('av-muted', muted ? '1' : '0'); } catch { /* storage blocked */ }
    document.documentElement.dataset.effects = muted ? 'off' : 'on'; // swoosh.js and Hero.jsx read this
    const onClick = e => {
      if (e.target.closest('.mood-gate') || document.documentElement.dataset.music === 'on') return;
      const button = e.target.closest('button, nav a');
      if (muted || !button || button.disabled) return;
      // The two buttons that turn the vegetable card over.
      const flips = button.matches('.cook-open, .veg-recipe .pill');
      play(flips ? 'flip' : button.dataset.sound || 'tap');
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [muted]);

  return (
    <>
      <span ref={music} />
      <MusicNudge />
      <button type="button" className="mute" onClick={() => setMuted(!muted)} aria-label={muted ? 'Turn sounds on' : 'Turn sounds off'}>
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 9h4l5-4v14l-5-4H4Z" />
          <path d={muted ? 'M16 9l5 6M21 9l-5 6' : 'M16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12'} />
        </svg>
      </button>
    </>
  );
}

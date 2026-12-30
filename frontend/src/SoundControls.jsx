import { useEffect, useRef, useState } from 'react';
import mountMusic from './music.js';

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
  select: () => { tone(659, 0, 0.15); tone(988, 0.08, 0.2); }
};
function play(name) {
  try { context ||= new AudioContext(); context.resume(); SOUNDS[name](); } catch { /* no audio on this device */ }
}
const readMuted = () => { try { return localStorage.getItem('av-muted') === '1'; } catch { return false; } };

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
      if (!muted && button && !button.disabled) play(button.dataset.sound || 'tap');
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [muted]);

  return (
    <>
      <span ref={music} />
      <button type="button" className="mute" onClick={() => setMuted(!muted)} aria-label={muted ? 'Turn sounds on' : 'Turn sounds off'}>{muted ? '🔇' : '🔊'}</button>
    </>
  );
}
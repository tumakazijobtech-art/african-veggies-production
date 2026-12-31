import { useEffect, useRef, useState } from 'react';
import { playSwoosh, unlockSwoosh } from './swoosh.js';
import './RotatingFood.css';

const FOODS = ['chapo', 'ugali', 'chips', 'Indomie', 'githeri', 'rice', 'smokies','Sweet Potatoes','Spaghetti'];

export default function RotatingFood() {
  const [index, setIndex] = useState(0);
  const ref = useRef(null);

  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = setInterval(() => setIndex(i => (i + 1) % FOODS.length), 2800);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const events = new AbortController();
    const options = { capture: true, signal: events.signal };
    document.addEventListener('click', unlockSwoosh, options);
    document.addEventListener('keydown', unlockSwoosh, options);
    return () => events.abort();
  }, []);

  useEffect(() => {
    if (index === 0 && !ref.current) return;
    // Stay quiet if the hero is hidden, the words are out of view or the video is open.
    // A hidden element has no boxes, but reports zeros that look like it is on screen.
    if (!ref.current?.getClientRects().length) return;
    const box = ref.current?.getBoundingClientRect();
    if (!box || box.bottom < 0 || box.top > window.innerHeight) return;
    if (document.querySelector('.video-modal')) return;
    playSwoosh();
  }, [index]);

  let n = 0; // letter position, so each one starts a little after the last
  return (
    // The wrapper stays put; the new key inside restarts the animation for each food.
    <span ref={ref} style={{ display: 'block' }} aria-hidden="true">
      <span className="food" key={index}>
        {FOODS[index].split(' ').map((word, w) => (
          <span key={w}>
            {w > 0 && ' '}
            <span className="food-word">
              {[...word].map((letter, i) => <span key={i} className="food-letter" style={{ '--n': n++ }}>{letter}</span>)}
            </span>
          </span>
        ))}
      </span>
    </span>
  );
}
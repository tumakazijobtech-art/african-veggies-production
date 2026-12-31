import { createPortal } from 'react-dom';
import pickMusic from './ownMusic.js';
import './MoodGate.css';

// A small question at the bottom of the screen. It does not block the order.
export default function OrderMusic({ onClose }) {
  const answer = yes => {
    // Sent during the click, so the browser allows the music to start.
    if (yes) window.dispatchEvent(new Event('av-play'));
    onClose();
  };
  return createPortal(
    <div className="order-music" role="region" aria-label="Music while you order">
      <p>Would you like some music as you order?</p>
      <button type="button" onClick={() => answer(true)}>Yes, please</button>
      <button type="button" onClick={() => pickMusic(onClose)}>Use my own</button>
      <button type="button" onClick={() => answer(false)}>No, thanks</button>
    </div>,
    document.body
  );
}
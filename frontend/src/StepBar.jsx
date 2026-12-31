import { createPortal } from 'react-dom';
import './StepBar.css';

// Stays at the bottom of the screen on phones and laptops.
export default function StepBar({ onBack, children }) {
  return createPortal(
    <div className="stepbar">
      <button type="button" className="stepbar-back" onClick={onBack}>← Back</button>
      <div className="stepbar-main">{children}</div>
    </div>,
    document.body
  );
}
import { useEffect, useRef } from 'react';
import './FavouritePrompt.css';

export default function FavouritePrompt({ outlet, onYes, onNo }) {
  const box = useRef(null);
  useEffect(() => {
    const dialog = box.current;
    if (!dialog.open) dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    // Escape shows the full list, the same as choosing another point.
    <dialog ref={box} className="favprompt" aria-labelledby="favprompt-title" onCancel={e => { e.preventDefault(); onNo(); }}>
      <h2 id="favprompt-title">Collect at {outlet.name} again?</h2>
      <p>{outlet.location}</p>
      <button type="button" className="favprompt-yes" autoFocus onClick={onYes}>Yes, collect here</button>
      <button type="button" className="favprompt-no" onClick={onNo}>No, choose another</button>
    </dialog>
  );
}
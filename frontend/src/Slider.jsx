import { useEffect, useRef, useState } from 'react';

export default function Slider({ name, files = [] }) {
  const track = useRef(null);
  const [active, setActive] = useState(false);
  const move = step => {
    const t = track.current;
    const i = (Math.round(t.scrollLeft / t.clientWidth) + step + files.length) % files.length;
    t.scrollTo({ left: i * t.clientWidth, behavior: 'smooth' });
  };
  // Slides by itself only while hovered or focused, as in the demo.
  useEffect(() => {
    if (!active || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = setInterval(() => move(1), 2500);
    return () => clearInterval(timer);
  }, [active]);

  return (
    <div className="slider" role="group" aria-label={`${name} pictures`}
      onMouseEnter={() => setActive(true)} onMouseLeave={() => setActive(false)}
      onFocus={() => setActive(true)} onBlur={() => setActive(false)}>
      <div className="track" tabIndex="0" ref={track}>
        {files.map((file, i) => (
          <figure key={file}>
            <img src={`/images/${file}`} alt={`${name} ${i + 1}`} />
            <figcaption>{name} <span>{i + 1}/{files.length}</span></figcaption>
          </figure>
        ))}
      </div>
      <button type="button" className="nav prev" aria-label={`Previous picture of ${name}`} onClick={() => move(-1)}>‹</button>
      <button type="button" className="nav next" aria-label={`Next picture of ${name}`} onClick={() => move(1)}>›</button>
    </div>
  );
}

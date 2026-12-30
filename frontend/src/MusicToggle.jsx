import { useEffect, useRef } from 'react';
import mountMusic from './music.js'; // change this path if music.js is in another folder

export default function MusicToggle() {
  const holder = useRef(null);
  useEffect(() => mountMusic(holder.current), []);
  return <span ref={holder} />;
}
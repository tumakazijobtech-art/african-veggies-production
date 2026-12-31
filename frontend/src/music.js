'use strict';
import pickMusic from './ownMusic.js';

/* Each mood loops through its own songs.
   Put the files in public/music/ and list them under a mood.
   A mood with no songs stays quiet, so the swoosh plays instead. */
const PLAYLISTS = {
  happy: ['happy-main.mp3'],
  okay: ['/music/happy-music.mp3'],
  sad: [
    '/music/mandingue-afropop.mp3', // "Mandingue X Afropop", prod. Black ABG
  ],
};

export default function mountMusic(nav) {
  const events = new AbortController();
  const player = new Audio();
  player.volume = .25;
  let songs = PLAYLISTS.sad, index = 0, on = false, own = [];

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'music';
  const label = () => {
    button.textContent = on ? 'Music on' : 'Music off';
    document.documentElement.dataset.music = on ? 'on' : 'off'; // swoosh.js reads this
  };
  label();

  const videoOpen = () => !!document.querySelector('.video-modal');
  // Play only when music is on, the tab is visible and the video is closed.
  function update() {
    if (on && !document.hidden && !videoOpen()) {
      if (player.paused) player.play().catch(() => {});
    } else player.pause();
  }
  function load(i) {
    index = i % songs.length;
    player.src = songs[index];
  }
  load(0);
  player.addEventListener('ended', () => { load(index + 1); update(); }, { signal: events.signal });

  const set = value => { on = value; label(); update(); };
  button.onclick = () => set(!on);
  nav.append(button);

  const choose = document.createElement('button');
  choose.type = 'button';
  choose.className = 'music-own';
  choose.textContent = 'Use my music';
  choose.onclick = () => pickMusic();
  nav.append(choose);

  // The visitor's own files, kept only until the page is closed or reloaded.
  const forget = () => own.forEach(url => URL.revokeObjectURL(url));
  window.addEventListener('av-own-music', e => {
    forget();
    own = e.detail.map(file => URL.createObjectURL(file));
    songs = own; load(0); set(true);
    choose.textContent = 'Change my music';
  }, { signal: events.signal });

  // Sent by MoodGate.jsx when the visitor picks a mood.
  window.addEventListener('av-mood', e => {
    const list = PLAYLISTS[e.detail];
    if (!list?.length) return set(false);
    songs = list; load(0); set(true);
  }, { signal: events.signal });
  // Sent by OrderMusic.jsx when the visitor says yes.
  window.addEventListener('av-play', () => set(true), { signal: events.signal });
  document.addEventListener('visibilitychange', update, { signal: events.signal });
  const watcher = new MutationObserver(update); // pauses while the video is open
  watcher.observe(document.body, { childList: true, subtree: true });

  return () => { events.abort(); watcher.disconnect(); player.pause(); forget(); button.remove(); choose.remove(); delete document.documentElement.dataset.music; };
}
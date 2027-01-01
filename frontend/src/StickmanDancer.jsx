import { useEffect, useRef, useState } from 'react';

// Simplified stickman takes on: Isikuti and Lipala (Kenya), Gwara Gwara (South Africa), Shaku Shaku (Nigeria)
const MOVES = ['isikuti', 'gwara', 'lipala', 'shaku'];

// [what he says, how he moves]
const PAGES = {
  order: ['Fresh greens this way.', 'lecture'],
  about: ['Here is our story.', 'lecture'],
  trace: ["Let's see where your greens came from.", 'lecture'],
  mine: ['Checking on your orders.', 'lecture'],
  signup: ['A new comrade! Karibu.', 'wave'],
};
// Signals other components can send: dispatchEvent(new CustomEvent('stickman', { detail: 'ordered' }))
const ACTIONS = {
  basket: ['Good pick!', 'isikuti'],
  ordered: ['Asante, comrade!', 'gwara'],
  error: ['Hmm, that did not work. Try again.', 'scratch'],
};

// Shared when the visitor goes quiet for a minute
const MOTIVATION = [
  'Small steps count. Add one serving of greens to your supper this week.',
  'Cooking tonight? Invite a comrade. A shared pot goes further.',
  'Your first year can be your strongest. Start with one good meal.',
  'Every bunch bought and eaten is one less wasted. Visit the shop.',
];

const css = `
.stickman { position:fixed; z-index:9999; display:flex; flex-direction:column; align-items:flex-start; pointer-events:none; animation:enter 1.5s ease-out;
  left:calc(12px + env(safe-area-inset-left, 0px));
  bottom:calc(var(--stickman-bottom, 96px) + env(safe-area-inset-bottom, 0px)); }
.stickman button { pointer-events:auto; cursor:pointer; background:none; border:0; padding:0; touch-action:manipulation; -webkit-tap-highlight-color:transparent; }
.stickman .close { min-width:32px; min-height:32px; font-size:12px; color:#222; background:#fff; border-radius:8px; }
.stickman svg { display:block; width:72px; overflow:visible; fill:none; stroke:#222; stroke-width:4; stroke-linecap:round; filter:drop-shadow(0 0 2px #fff); }
.stickman .all, .stickman .top { transform-origin:40px 65px; }
.stickman .arm-l, .stickman .arm-r { transform-origin:40px 45px; }
.stickman .leg-l, .stickman .leg-r { transform-origin:40px 75px; }

.isikuti .all { animation:step 1s ease-in-out infinite; }
.isikuti .top { animation:sway .5s ease-in-out infinite alternate; }
.isikuti .arm-l { animation:pumpL .5s ease-in-out infinite alternate; }
.isikuti .arm-r { animation:pumpR .5s ease-in-out infinite alternate; }
.isikuti .leg-l { animation:kickL 1s infinite; }
.isikuti .leg-r { animation:kickR 1s infinite; }

.gwara .all { animation:step 1.2s ease-in-out infinite; }
.gwara .arm-r { animation:circle .6s linear infinite; }
.gwara .arm-l { animation:pumpL .6s ease-in-out infinite alternate; }
.gwara .leg-r { animation:kickR .6s infinite; }

.lipala .all { animation:step 1s ease-in-out infinite; }
.lipala .top { animation:sway .5s ease-in-out infinite alternate; }
.lipala .arm-l { transform:rotate(60deg); }
.lipala .arm-r { animation:pumpR .25s ease-in-out infinite alternate; }
.lipala .leg-l { animation:kickL 1s infinite; }

.shaku .top { animation:sway .4s ease-in-out infinite alternate; }
.shaku .arm-l { animation:crossL .4s ease-in-out infinite alternate; }
.shaku .arm-r { animation:crossR .4s ease-in-out infinite alternate; }
.shaku .leg-l { animation:kickL .8s infinite; }
.shaku .leg-r { animation:kickR .8s infinite; }

@keyframes crossL { from { transform:rotate(-30deg); } to { transform:rotate(-80deg); } }
@keyframes crossR { from { transform:rotate(30deg); } to { transform:rotate(80deg); } }
.pointer { display:none; }
.lecture .pointer { display:inline; }
.lecture .top { animation:lean 3s ease-in-out infinite; }
.lecture .arm-r { animation:point 2s ease-in-out infinite; }
.lecture .arm-l { animation:explain 1.6s ease-in-out infinite; }
.talking .mouth { animation:talk .35s ease-in-out infinite alternate; transform-origin:40px 31px; }
@keyframes lean { 50% { transform:rotate(5deg); } }
@keyframes point { 0%,100% { transform:rotate(-80deg); } 50% { transform:rotate(-105deg); } }
@keyframes explain { 0%,100% { transform:rotate(15deg); } 50% { transform:rotate(60deg); } }
@keyframes talk { from { transform:scaleY(.4); } to { transform:scaleY(1.6); } }
.stickman .body-button { touch-action:none; cursor:grab; }
.walk .arm-l, .walk .leg-r { animation:swing .5s ease-in-out infinite alternate; }
.walk .arm-r, .walk .leg-l { animation:swing .5s ease-in-out infinite alternate-reverse; }
@keyframes swing { from { transform:rotate(-30deg); } to { transform:rotate(30deg); } }
@keyframes enter { from { transform:translateX(-150%); } }
.wave .arm-r { animation:wave .5s ease-in-out infinite; }
.scratch .arm-r { animation:scratch .3s ease-in-out infinite alternate; }
@keyframes wave { 0%,100% { transform:rotate(-90deg); } 50% { transform:rotate(-130deg); } }
@keyframes scratch { from { transform:rotate(-135deg); } to { transform:rotate(-150deg); } }
@keyframes step { 25% { transform:translateX(-9px); } 75% { transform:translateX(9px); } }
@keyframes sway { from { transform:rotate(-12deg); } to { transform:rotate(12deg); } }
@keyframes pumpL { from { transform:rotate(40deg); } to { transform:rotate(110deg); } }
@keyframes pumpR { from { transform:rotate(-110deg); } to { transform:rotate(-40deg); } }
@keyframes kickL { 25% { transform:rotate(30deg); } }
@keyframes kickR { 75% { transform:rotate(-30deg); } }
@keyframes circle { to { transform:rotate(-360deg); } }

.stickman-say { max-width:200px; margin:0 0 6px; padding:8px 12px; border-radius:14px 14px 14px 2px; background:#fff; color:#222; border:2px solid #222; font-size:13px; }
@media (max-width:600px), (max-height:500px) {
  .stickman-say { max-width:160px; font-size:12px; padding:6px 10px; }
  .stickman { left:calc(6px + env(safe-area-inset-left, 0px)); }
  .stickman svg { width:48px; }
}
@media (prefers-reduced-motion: reduce) { .stickman * { animation:none !important; } }
`;

// Remember every player that calls play(), even one that is not on the page
const players = new Set();
if (typeof window !== 'undefined') {
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function (...args) {
    players.add(this);
    return play.apply(this, args);
  };
}

// Pass `playing` for sound this component cannot detect
export default function StickmanDancer({ playing = false }) {
  const [mediaPlaying, setMediaPlaying] = useState(false);
  const [move, setMove] = useState('');
  const [hidden, setHidden] = useState(false);
  const next = useRef(0);
  const [fact, setFact] = useState('');
  const count = useRef(0);
  const timer = useRef();
  const [walking, setWalking] = useState(true);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const drag = useRef(null);
  const dragged = useRef(false);

  // Walks in on arrival, then walks along while the visitor scrolls
  useEffect(() => {
    let stop = setTimeout(() => setWalking(false), 1500);
    const onScroll = () => {
      clearTimeout(stop);
      setWalking(true);
      stop = setTimeout(() => setWalking(false), 300);
    };
    addEventListener('scroll', onScroll, { passive: true });
    return () => { clearTimeout(stop); removeEventListener('scroll', onScroll); };
  }, []);

  // Visitors can drag him out of the way
  const grab = e => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX - pos.x, y: e.clientY - pos.y, startX: e.clientX, startY: e.clientY };
    dragged.current = false;
  };
  const pull = e => {
    const d = drag.current;
    if (!d) return;
    if (Math.hypot(e.clientX - d.startX, e.clientY - d.startY) > 6) dragged.current = true;
    if (dragged.current) setPos({ x: e.clientX - d.x, y: e.clientY - d.y });
  };
  const drop = () => { drag.current = null; };
  const dancing = playing || mediaPlaying;
  const dancingRef = useRef(dancing);
  dancingRef.current = dancing;

  // One reaction at a time, for 5 seconds
  const react = ([words, how]) => {
    // Stay quiet while someone is signing in or typing
    if (/^#(login|reset)/.test(location.hash) || document.activeElement?.matches('input, textarea, select')) return;
    clearTimeout(timer.current);
    setFact(words);
    setMove(how);
    timer.current = setTimeout(() => {
      setFact('');
      setMove(dancingRef.current ? MOVES[next.current % MOVES.length] : 'lecture');
    }, 5000);
  };

  useEffect(() => {
    const id = setInterval(() => {
      document.querySelectorAll('audio, video').forEach(el => players.add(el));
      setMediaPlaying([...players].some(m => !m.paused && !m.ended && !m.muted && m.volume > 0));
    }, 500);
    return () => clearInterval(id);
  }, []);

  // Dance while music plays, otherwise stand ready with the pointer
  useEffect(() => {
    if (!dancing) { setMove('lecture'); return; }
    setFact('');
    const step = () => setMove(MOVES[next.current++ % MOVES.length]);
    step();
    const id = setInterval(step, 4000);
    return () => clearInterval(id);
  }, [dancing]);

  // React to what the visitor does on the site
  useEffect(() => {
    const page = () => location.hash.slice(1).split('/')[0] || 'order';
    let last = page();
    const onHash = () => {
      const now = page();
      const signedIn = ['login', 'signup'].includes(last) && localStorage.getItem('av-token');
      last = now;
      if (signedIn) react(['Karibu, comrade!', 'wave']);
      else if (PAGES[now]) react(PAGES[now]);
    };
    const onOrdering = () => react(["Let's build your order.", 'lecture']);
    const onAction = e => ACTIONS[e.detail] && react(ACTIONS[e.detail]);

    let idle;
    const rest = () => {
      clearTimeout(idle);
      idle = setTimeout(() => {
        react([MOTIVATION[count.current++ % MOTIVATION.length], 'wave']);
        rest();
      }, 60000);
    };
    const activity = ['pointerdown', 'keydown', 'scroll'];
    activity.forEach(type => addEventListener(type, rest, { passive: true }));
    addEventListener('hashchange', onHash);
    addEventListener('av-collapse-hero', onOrdering);
    addEventListener('stickman', onAction);
    rest();
    const hello = setTimeout(() => react(['Niaje comrade! Karibu.', 'wave']), 1500);
    return () => {
      clearTimeout(idle);
      clearTimeout(hello);
      clearTimeout(timer.current);
      activity.forEach(type => removeEventListener(type, rest));
      removeEventListener('hashchange', onHash);
      removeEventListener('av-collapse-hero', onOrdering);
      removeEventListener('stickman', onAction);
    };
  }, []);

  if (hidden) return null;

  return (
    <div className="stickman" style={{ translate: `${pos.x}px ${pos.y}px` }}>
      <style>{css}</style>
      <button type="button" className="close" aria-label="Hide the stickman" onClick={() => setHidden(true)}>✕</button>
      {fact && <p className="stickman-say" role="status">{fact}</p>}
      <button type="button" className="body-button" aria-label="Make the stickman wave"
        onPointerDown={grab} onPointerMove={pull} onPointerUp={drop} onPointerCancel={drop}
        onClick={() => { if (!dancing && !dragged.current) react(['Niaje!', 'wave']); }}>
        <svg viewBox="0 0 80 110" className={`${walking && !dancing ? 'walk' : move}${fact ? ' talking' : ''}`} aria-hidden="true">
          <g className="all">
            <g className="top">
              <circle cx="40" cy="25" r="13" fill="#fff" />
              <path d="M35 22h.1M45 22h.1" />
              <path className="mouth" d="M34 30q6 5 12 0" />
              <g strokeLinecap="butt">
                <path d="M40 38v11" stroke="#000" />
                <path d="M40 49v2M40 62v2" stroke="#fff" />
                <path d="M40 51v11" stroke="#b00" />
                <path d="M40 64v11" stroke="#060" />
              </g>
              <path className="arm-l" d="M40 45L20 68" />
              <g className="arm-r">
                <path d="M40 45L60 68" />
                <path className="pointer" d="M60 68L74 84" strokeWidth="2" />
              </g>
            </g>
            <path className="leg-l" d="M40 75L25 105" />
            <path className="leg-r" d="M40 75L55 105" />
          </g>
        </svg>
      </button>
    </div>
  );
}   
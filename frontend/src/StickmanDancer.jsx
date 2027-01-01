import { useEffect, useRef, useState } from 'react';

// Simplified stickman takes on: Isikuti and Lipala (Kenya), Gwara Gwara (South Africa), Shaku Shaku (Nigeria)
const MOVES = ['isikuti', 'gwara', 'lipala', 'shaku'];

// Shown while no music plays. Check the sources before adding to this list.
const FACTS = [
  '2 in 3 students surveyed at Moi and Eldoret universities lacked secure access to food.',
  'Lecture at 8. Nothing certain to eat. 67.1% of students in that survey faced food insecurity.',
  'About 1 in 12 Kenyatta University students studied was underweight. That could be your desk mate.',
  'First-year and male students in that study were more likely to be underweight.',
  'While students go short, about 34% of Kenya\u2019s indigenous leafy greens are lost before they are eaten. (TechnoServe)',
];

// One for each fact: something small the visitor can do
const MOTIVATION = [
  'You can help change one plate. Start with a comrade you know.',
  'Small steps count. Add one serving of greens to your supper this week.',
  'Cooking tonight? Invite a comrade. A shared pot goes further.',
  'Your first year can be your strongest. Start with one good meal.',
  'Every bunch bought and eaten is one less wasted. Visit the shop.',
];
// Fact, then motivation, then the next fact
const MESSAGES = FACTS.flatMap((fact, i) => [fact, MOTIVATION[i % MOTIVATION.length]]);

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

  const tell = () => {
    clearTimeout(timer.current);
    setFact(MESSAGES[count.current++ % MESSAGES.length]);
    timer.current = setTimeout(() => setFact(''), 8000);
  };

  useEffect(() => {
    const id = setInterval(() => {
      document.querySelectorAll('audio, video').forEach(el => players.add(el));
      setMediaPlaying([...players].some(m => !m.paused && !m.ended && !m.muted && m.volume > 0));
    }, 500);
    return () => clearInterval(id);
  }, []);

  // Dance while music plays, share facts while it is quiet
  useEffect(() => {
    const step = () => setMove(MOVES[next.current++ % MOVES.length]);
    let first;
    if (dancing) { setFact(''); step(); }
    else { setMove('lecture'); first = setTimeout(tell, 2000); }
    const id = setInterval(dancing ? step : tell, dancing ? 4000 : 14000);
    return () => { clearTimeout(first); clearInterval(id); clearTimeout(timer.current); };
  }, [dancing]);

  if (hidden) return null;

  return (
    <div className="stickman" style={{ translate: `${pos.x}px ${pos.y}px` }}>
      <style>{css}</style>
      <button type="button" className="close" aria-label="Hide the stickman" onClick={() => setHidden(true)}>✕</button>
      {fact && <p className="stickman-say" role="status">{fact}</p>}
      <button type="button" className="body-button" aria-label="Show the next message"
        onPointerDown={grab} onPointerMove={pull} onPointerUp={drop} onPointerCancel={drop}
        onClick={() => { if (!dancing && !dragged.current) tell(); }}>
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
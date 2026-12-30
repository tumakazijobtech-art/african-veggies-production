// Soft "nudge" sounds made in the browser. Each food change plays the next one.
let ctx, turn = 0;

// Browsers only allow sound after a tap or key press, so call this from one.
export function unlockSwoosh() {
  try {
    ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  } catch (e) {}
}

// A volume control that rises quickly, then fades away.
function fade(out, start, length, peak) {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(.0001, start);
  gain.gain.exponentialRampToValueAtTime(peak, start + .02);
  gain.gain.exponentialRampToValueAtTime(.0001, start + length);
  gain.connect(out);
  return gain;
}

// One note, which can slide from one pitch to another.
function tone(out, delay, from, to, length, peak = 1, type = 'sine') {
  const start = ctx.currentTime + delay, o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(from, start);
  o.frequency.exponentialRampToValueAtTime(to, start + length);
  o.connect(fade(out, start, length, peak));
  o.start(start);
  o.stop(start + length);
}

// Each nudge is two quick taps: [first pitch, second pitch, gap in seconds, tone].
const NUDGES = [
  [520, 780, .13, 'sine'],      // rising "hey there"
  [660, 660, .12, 'triangle'],  // knock knock
  [880, 660, .15, 'sine'],      // gentle "ding dong"
  [440, 660, .10, 'triangle'],  // quick poke
];

const SOUNDS = NUDGES.map(([first, second, gap, type]) => out => {
  // Each tap drops slightly in pitch, which makes it feel like a bump.
  tone(out, 0, first * 1.15, first, .11, .8, type);
  tone(out, gap, second * 1.15, second, .18, 1, type);
});

export function playSwoosh(volume = .18) {
  if (!ctx || ctx.state !== 'running' || document.hidden) return;
  if (document.documentElement.dataset.music === 'on') return; // no effects over music
  if (document.documentElement.dataset.effects === 'off') return; // the visitor chose silence
  const out = ctx.createGain();
  out.gain.value = volume;
  out.connect(ctx.destination);
  SOUNDS[turn++ % SOUNDS.length](out);
}
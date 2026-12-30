import { useEffect, useState } from 'react';
import './NewsTicker.css';

const SOURCES = [
  { name: 'Kenya STEPS survey 2015', url: 'https://cdn.who.int/media/docs/default-source/ncds/ncd-surveillance/data-reporting/keynya/kenya-2015-steps-report.pdf?sfvrsn=5b9d5782_5' },
  { name: 'Kenyatta University study', url: 'https://www.ncbi.nlm.nih.gov/pmc/articles/PMC9222637/' },
  { name: 'WHO Kenya 2025 report, via Nation', url: 'https://nation.africa/kenya/health/lifestyle-diseases-now-dominate-kenya-s-health-burden-5426280' },
];

const STORIES = [
  { big: '94%', text: 'of Kenyan adults miss five daily servings of fruit and vegetables', src: 1 },
  { big: '1 in 2', text: 'hospital admissions in Kenya are for non-communicable diseases', src: 3 },
  { big: '41%', text: 'of deaths in Kenya are from non-communicable diseases', src: 3 },
  { big: 'Nearly 1 in 5', text: 'Kenyan adults eat no fruit or vegetables on a typical day', src: 1 },
  { big: '8 in 10', text: 'young adults studied at Kenyatta University eat less than WHO advises', src: 2 },
  { big: 'Only 3%', text: 'of Kenyans surveyed had none of five major disease risk factors', src: 1 },
];

function Cite({ n, hidden }) {
  const s = SOURCES[n - 1];
  return (
    <sup>
      <a className="tvnews-cite" href={s.url} target="_blank" rel="noopener noreferrer"
        aria-label={`Source ${n}: ${s.name}`} title={s.name} tabIndex={hidden ? -1 : undefined}>[{n}]</a>
    </sup>
  );
}

const nairobiTime = () =>
  new Intl.DateTimeFormat('en-KE', { timeZone: 'Africa/Nairobi', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date());

export default function NewsTicker() {
  const [i, setI] = useState(0);
  const [time, setTime] = useState(nairobiTime);
  const [paused, setPaused] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [held, setHeld] = useState(false);
  const stopped = paused || held;

  useEffect(() => {
    const clock = setInterval(() => setTime(nairobiTime()), 10000);
    return () => clearInterval(clock);
  }, []);

  useEffect(() => {
    if (stopped) return;
    const next = setInterval(() => setI(n => (n + 1) % STORIES.length), 5000);
    return () => clearInterval(next);
  }, [stopped]);

  const story = STORIES[i];

  return (
    <section className="tvnews" data-paused={stopped} aria-label="Kenya nutrition news"
      onMouseEnter={() => setHeld(true)} onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}>
      <div className="tvnews-lead">
        <div className="tvnews-flag"><span className="tvnews-dot" aria-hidden="true" />Health alert</div>
        <p className="tvnews-headline" key={i}>
          <strong>{story.big}</strong> {story.text}<Cite n={story.src} />
        </p>
        <button type="button" className="tvnews-pause" onClick={() => setPaused(!paused)}>
          {paused ? 'Play' : 'Pause'}
        </button>
      </div>

      <div className="tvnews-crawl">
        <time className="tvnews-clock">{time} EAT</time>
        <div className="tvnews-window">
          <div className="tvnews-track">
            {[false, true].map(copy => (
              <ul key={String(copy)} aria-hidden={copy || undefined}>
                {STORIES.map(s => (
                  <li key={s.big}><strong>{s.big}</strong> {s.text}<Cite n={s.src} hidden={copy} /></li>
                ))}
              </ul>
            ))}
          </div>
        </div>
      </div>

      <ol className="tvnews-sources">
        {SOURCES.map((s, n) => (
          <li key={s.url}>[{n + 1}] <a href={s.url} target="_blank" rel="noopener noreferrer">{s.name}</a></li>
        ))}
      </ol>
    </section>
  );
}
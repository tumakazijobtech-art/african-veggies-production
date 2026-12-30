import { useState } from 'react';
import RotatingFood from './RotatingFood.jsx';
import MoodGate from './MoodGate.jsx';
import OrderMusic from './OrderMusic.jsx';

export default function Hero() {
  const [about, setAbout] = useState(false);
  const [video, setVideo] = useState(false);
  const [askMusic, setAskMusic] = useState(false);
  const [asked, setAsked] = useState(false);
  const toOrder = e => {
    e.preventDefault();
    document.getElementById('view').scrollIntoView({ behavior: 'smooth' });
    // Ask once, unless music is already on or the visitor chose silence.
    const { music, effects } = document.documentElement.dataset;
    if (!asked && music !== 'on' && effects !== 'off') { setAskMusic(true); setAsked(true); }
  };
  return (
    <section className="hero">
      <MoodGate onOrder={toOrder} />
      {askMusic && <OrderMusic onClose={() => setAskMusic(false)} />}
  <svg className="hero-contours" viewBox="0 0 1200 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
    <g fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round">
      <path d="M-100,160 C180,120 380,220 600,170 S1020,120 1300,170"/>
      <path d="M-100,240 C180,200 380,300 600,250 S1020,200 1300,250"/>
      <path d="M-100,320 C180,270 380,380 600,320 S1020,270 1300,320"/>
      <path d="M-100,410 C180,360 380,470 600,410 S1020,360 1300,410"/>
      <path d="M-100,490 C180,440 380,550 600,490 S1020,440 1300,490"/>
      <path d="M-100,570 C180,530 380,630 600,580 S1020,530 1300,580"/>
      <path d="M-100,660 C180,620 380,720 600,670 S1020,620 1300,670"/>
    </g>
  </svg>

  <div className="wrap">
    <div className="hero-main">
      <h2 className="hero-title" aria-label="Comrade, your chapo could use some greens. Add something green.">
            Comrade, your <RotatingFood /> could use some greens.
            <span className="hero-tagline" aria-hidden="true">Add something green.</span>
          </h2>

      <div className="hero-about">
        <button type="button" className="hero-about-toggle" id="about-toggle" aria-expanded={about} onClick={() => setAbout(!about)} aria-controls="hero-about-panel">
          About this platform
          <svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true" focusable="false">
            <path d="M2 4.2l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </button>
        <div className="hero-about-panel" id="hero-about-panel" data-open={about}>
          <div className="hero-about-inner">
            <div className="hero-about-content">
              <p className="hero-copy">
                Pre-order clean indigenous vegetables linked to a farm batch and pick them up at your nearest campus outlet.
              </p>
              <p className="hero-sdg">
                Aligned with SDG 2 (Zero Hunger) &middot; SDG 3 (Good Health) &middot; SDG 12 (Responsible Consumption)
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="hero-actions">
        <a className="btn" href="#order" onClick={toOrder}>Pre-order greens</a>
        <button type="button" className="btn btn-ghost" id="open-why" onClick={() => setVideo(true)} aria-haspopup="dialog">
          <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true" focusable="false">
            <path d="M4 2.6v10.8a.6.6 0 0 0 .92.51l8.4-5.4a.6.6 0 0 0 0-1.02l-8.4-5.4A.6.6 0 0 0 4 2.6Z" fill="currentColor"/>
          </svg>
          Why we built this
        </button>
        <a className="hero-trace-link" href="#trace">Trace a batch</a>
      </div>
    </div>

    <div className="crates">
      <span><img data-veg="managu" src="/images/managu-1.jpeg" alt="Managu" /></span>
      <span><img data-veg="terere" src="/images/terere-1.jpeg" alt="Terere" /></span>
      <span><img data-veg="saget" src="/images/saget-1.jpeg" alt="Saget" /></span>
    </div>
  </div>

  <div className="ticker" aria-label="Alarming nutrition and burnout statistics">
    <div className="ticker-track">
      <span className="ticker-item"><strong id="stat-adults">94.8%</strong> of Kenyan adults eat under 5 servings of vegetables a day — <span className="ticker-warn">nearly everyone is missing the minimum</span> <a className="ticker-cite" href="https://www.gainhealth.org/" target="_blank" rel="noopener">GAIN</a></span>
      <span className="ticker-item"><strong id="stat-campus">~80%</strong> of university students fall <span className="ticker-warn">far below</span> the WHO vegetable target <a className="ticker-cite" href="https://pmc.ncbi.nlm.nih.gov/articles/PMC9222637/" target="_blank" rel="noopener">PMC 9222637</a></span>
      <span className="ticker-item"><strong id="stat-burnout">97%</strong> of under-30 hospital staff report <span className="ticker-warn">high burnout</span> — diet is part of the strain <span className="ticker-cite">KNH 2025</span></span>
      <span className="ticker-item">Diet-linked disease is <span className="ticker-warn">rising fastest</span> in the 18–35 group <a className="ticker-cite" href="https://www.who.int/" target="_blank" rel="noopener">WHO</a></span>
      <span className="ticker-item">SDG 2 &middot; SDG 3 &middot; SDG 12</span>

      <span className="ticker-item ticker-dup" aria-hidden="true"><strong>94.8%</strong> of Kenyan adults eat under 5 servings of vegetables a day — <span className="ticker-warn">nearly everyone is missing the minimum</span> <a className="ticker-cite" href="https://www.gainhealth.org/" target="_blank" rel="noopener">GAIN</a></span>
      <span className="ticker-item ticker-dup" aria-hidden="true"><strong>~80%</strong> of university students fall <span className="ticker-warn">far below</span> the WHO vegetable target <a className="ticker-cite" href="https://pmc.ncbi.nlm.nih.gov/articles/PMC9222637/" target="_blank" rel="noopener">PMC 9222637</a></span>
      <span className="ticker-item ticker-dup" aria-hidden="true"><strong>97%</strong> of under-30 hospital staff report <span className="ticker-warn">high burnout</span> — diet is part of the strain <span className="ticker-cite">KNH 2025</span></span>
      <span className="ticker-item ticker-dup" aria-hidden="true">Diet-linked disease is <span className="ticker-warn">rising fastest</span> in the 18–35 group <a className="ticker-cite" href="https://www.who.int/" target="_blank" rel="noopener">WHO</a></span>
      <span className="ticker-item ticker-dup" aria-hidden="true">SDG 2 &middot; SDG 3 &middot; SDG 12</span>
    </div>
  </div>
  {video && (
        <div className="video-modal">
          <div className="video-modal-backdrop" onClick={() => setVideo(false)} />
          <div className="video-modal-panel" role="dialog" aria-modal="true" aria-label="Why we built African Veggies">
            <button type="button" className="video-modal-close" aria-label="Close video" onClick={() => setVideo(false)}>×</button>
            <div className="video-frame"><iframe title="Why we built this" src="https://fast.wistia.net/embed/iframe/j4ygmbmdfi?autoPlay=true" allow="autoplay; fullscreen" /></div>
          </div>
        </div>
      )}
    </section>
  );
}
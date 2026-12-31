import { useEffect, useState } from 'react';
import RotatingFood from './RotatingFood.jsx';
import MoodGate from './MoodGate.jsx';
import NewsTicker from './NewsTicker.jsx';
import './HeroAbout.css';

export default function Hero({ aboutRequest }) {
  const [about, setAbout] = useState(false);
  const [video, setVideo] = useState(false);
  // Arriving through an About link shows the button closed.
  useEffect(() => { if (aboutRequest) setAbout(false); }, [aboutRequest]);
  const toOrder = e => {
    e.preventDefault();
    // Hides the hero and moves to the vegetables.
    window.dispatchEvent(new Event('av-collapse-hero'));
  };
  return (
    <section className="hero">
      <MoodGate />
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
            <div className="hero-actions hero-row">
              <a className="btn" href="#order" onClick={toOrder}>Pre-order greens</a>
              <button type="button" className="hero-about-toggle" id="about-toggle" aria-expanded={about} onClick={() => setAbout(!about)} aria-controls="hero-about-panel">
                About this platform
                <svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true" focusable="false">
                  <path d="M2 4.2l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </button>
            </div>
            <div className="hero-about-panel" id="hero-about-panel" data-open={about}>
              <div className="hero-about-inner">
                <div className="hero-about-content">
                  <p className="hero-copy">
                    Pre-order clean indigenous vegetables linked to a farm batch and pick them up at your nearest campus outlet.
                  </p>
                  <ul className="hero-sdg" aria-label="Aligned with these Sustainable Development Goals">
                    <li>SDG 2 · Zero Hunger</li>
                    <li>SDG 3 · Good Health</li>
                    <li>SDG 12 · Responsible Consumption</li>
                  </ul>
                  <button type="button" className="hero-why" tabIndex={about ? 0 : -1} id="open-why" onClick={() => setVideo(true)} aria-haspopup="dialog">
                    <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true" focusable="false">
                      <path d="M4 2.6v10.8a.6.6 0 0 0 .92.51l8.4-5.4a.6.6 0 0 0 0-1.02l-8.4-5.4A.6.6 0 0 0 4 2.6Z" fill="currentColor"/>
                    </svg>
                    Why we built this
                  </button>
                </div>
              </div>
            </div>
          </div>

        </div>

        <div className="crates">
          <span><img data-veg="managu" src="/images/managu-1.jpeg" alt="Managu" /></span>
          <span><img data-veg="terere" src="/images/terere-1.jpeg" alt="Terere" /></span>
          <span><img data-veg="saget" src="/images/saget-1.jpeg" alt="Saget" /></span>
        </div>
      </div>

      <NewsTicker />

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
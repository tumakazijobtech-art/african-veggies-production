import { useEffect, useState } from 'react';
import { api } from './api.js';
import Hero from './Hero.jsx';
import Shop from './Shop.jsx';
import Login from './Login.jsx';
import MyOrders from './MyOrders.jsx';
import NewProducts from './NewProducts.jsx';
import Trace from './Trace.jsx';
import Dashboard from './Dashboard.jsx';
import SoundControls from './SoundControls.jsx';
import './Nav.css';

const SOON = { mine: 'My orders', trace: 'Trace a batch' };
const HERO_SEEN = 'av-hero-seen'; // set after the first visit, so later visits open at the order section
const heroSeen = () => { try { return localStorage.getItem(HERO_SEEN) === '1'; } catch { return false; } };

export default function App() {
  const [user, setUser] = useState(null);
  const [page, setPage] = useState(location.hash.slice(1) || 'order');
  const [menu, setMenu] = useState(false);
  const [collapsed, setCollapsed] = useState(heroSeen);
  const [aboutTaps, setAboutTaps] = useState(0);

  useEffect(() => {
    const onHash = () => { setPage(location.hash.slice(1) || 'order'); setMenu(false); };
    addEventListener('hashchange', onHash);
    if (localStorage.getItem('av-token')) {
      api('/auth/me').then(d => setUser(d.user)).catch(e => { if (e.status === 401) localStorage.removeItem('av-token'); });
    }
    return () => removeEventListener('hashchange', onHash);
  }, []);

  // Sent by the pre-order button and by the order steps.
  useEffect(() => {
    const collapse = () => {
      setCollapsed(true);
      if (location.hash === '#about') location.hash = 'order';
      requestAnimationFrame(() => document.getElementById('view')?.scrollIntoView());
    };
    addEventListener('av-collapse-hero', collapse);
    return () => removeEventListener('av-collapse-hero', collapse);
  }, []);

  const staff = user && user.role !== 'customer';
  const done = u => { setUser(u); location.hash = u.role === 'customer' ? 'order' : 'dashboard'; };
  const logout = () => { localStorage.removeItem('av-token'); setUser(null); location.hash = 'order'; };
  const link = (id, label) => <a href={`#${id}`} className={page === id ? 'active on' : ''} aria-current={page === id ? 'page' : undefined}>{label}</a>;

  const signingIn = ['login', 'signup', 'reset'].includes(page) && !user;
  const home = !signingIn && !(page === 'dashboard' && staff) && !SOON[page] && !page.startsWith('trace/');

  // The hero is open on the first visit only. The About link opens it again.
  useEffect(() => {
    if (!home) return;
    try { localStorage.setItem(HERO_SEEN, '1'); } catch { /* storage blocked */ }
  }, [home]);
  // About always goes to the hero at the top, even when About is already open.
  useEffect(() => {
    if (page !== 'about') return;
    const frame = requestAnimationFrame(() => scrollTo({ top: 0, behavior: 'instant' }));
    return () => cancelAnimationFrame(frame);
  }, [page, aboutTaps]);

  return (
    <>
      <div className="topbar">
        <a className="brand" href="#order"><img src="/images/African Veggies Origin Logo.png" alt="African Veggies" style={{ height: 60, borderRadius: 15 }} /></a>
        {/* The menu is only hidden, never removed, so the music keeps playing. */}
        <nav id="site-menu" className="wrap" aria-label="Sections" data-open={menu} onClick={e => {
          const tapped = e.target.closest('a');
          if (tapped) setMenu(false);
          if (tapped?.hash === '#about') setAboutTaps(n => n + 1);
        }}>
          {link('order', 'Order')}
          {link('about', 'About')}
          {Object.entries(SOON).map(([id, label]) => <span key={id}>{link(id, label)}</span>)}
          {staff && link('dashboard', 'Dashboard')}
          {user ? <a href="#order" onClick={logout}>Log out</a> : <>{link('login', 'Log in')}{link('signup', 'Sign up')}</>}
          <SoundControls />
        </nav>
        <div className="topbar-actions">
          <button type="button" className="menu-toggle" aria-expanded={menu} aria-controls="site-menu" aria-label={menu ? 'Close menu' : 'Open menu'} onClick={() => setMenu(!menu)}>
            <span /><span /><span />
          </button>
        </div>
      </div>
      {signingIn ? <Login key={page} mode={page} onDone={done} />
        : page === 'dashboard' && staff ? <><Dashboard user={user} />{user.role === 'admin' && <NewProducts user={user} />}</>
        : page === 'mine' ? (user ? <MyOrders /> : <Login key="login" mode="login" onDone={done} />)
        : page === 'trace' || page.startsWith('trace/') ? <Trace code={page.slice(6)} />
        : SOON[page] ? <main className="wrap" id="view"><h1>{SOON[page]}</h1><p>This page is coming soon.</p></main>
        // The hero is hidden rather than removed, so anything playing inside it carries on.
        : <><div hidden={collapsed && page !== 'about'}><Hero /></div><Shop /></>}
      <footer className="wrap">
        <aside className="safety">
          <h2>Food safety notice</h2>
          <p><b>Before you eat:</b> wash vegetables in safe water and cook them thoroughly.</p>
          <p>African Veggies does not treat or prevent <em>H. pylori</em> or any other illness. A trace record shows what was reported about a batch.</p>
          <p>If you have ongoing stomach pain, kindly visit a health facility for testing.</p>
        </aside>
      </footer>
    </>
  );
}
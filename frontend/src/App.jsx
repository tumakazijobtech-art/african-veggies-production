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
import SafetyNotice from './SafetyNotice.jsx';
import StickmanDancer from './StickmanDancer.jsx';
import { isOrdering } from './order.js';
import './StepBar.css';
import './Glass.css';
import './Nav.css';

const SOON = { mine: 'My orders', trace: 'Trace a batch' };
export default function App() {
  const [user, setUser] = useState(null);
  const [page, setPage] = useState(location.hash.slice(1) || 'order');
  const [menu, setMenu] = useState(false);
  const [collapsed, setCollapsed] = useState(isOrdering) /* the hero shows on every visit, except mid-order */;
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
    const expand = () => setCollapsed(false);
    addEventListener('av-collapse-hero', collapse);
    addEventListener('av-show-hero', expand);
    return () => { removeEventListener('av-collapse-hero', collapse); removeEventListener('av-show-hero', expand); };
  }, []);

  const staff = user && user.role !== 'customer';
  const done = u => { setUser(u); if (isOrdering()) setCollapsed(true); location.hash = u.role === 'customer' ? 'order' : 'dashboard'; };
  const logout = () => { localStorage.removeItem('av-token'); setUser(null); setCollapsed(false); location.hash = 'order'; };
  // Logo and Order bring the hero back, unless an order is under way.
  const goHome = () => { if (isOrdering()) return; setCollapsed(false); requestAnimationFrame(() => scrollTo({ top: 0, behavior: 'instant' })); };
  const link = (id, label) => <a href={`#${id}`} className={page === id ? 'active on' : ''} aria-current={page === id ? 'page' : undefined}>{label}</a>;

  const signingIn = ['login', 'signup', 'reset'].includes(page) && !user;
  // About always goes to the hero at the top, even when About is already open.
  useEffect(() => {
    if (page !== 'about') return;
    const frame = requestAnimationFrame(() => scrollTo({ top: 0, behavior: 'instant' }));
    return () => cancelAnimationFrame(frame);
  }, [page, aboutTaps]);

  return (
    <>
      <div className="topbar">
        <a className="brand" href="#order" onClick={goHome}><img src="/images/african-veggies-logo.svg" alt="African Veggies" style={{ height: 60, borderRadius: 15 }} /></a>
        {/* The menu is only hidden, never removed, so the music keeps playing. */}
        <nav id="site-menu" className="wrap" aria-label="Sections" data-open={menu} onClick={e => {
          const tapped = e.target.closest('a');
          if (tapped) setMenu(false);
          if (tapped?.hash === '#about') setAboutTaps(n => n + 1);
          if (tapped?.hash === '#order' && tapped.textContent === 'Order') goHome();
        }}>
          {link('order', 'Order')}
          <span>{link('about', 'About')}</span>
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
        : <><div hidden={collapsed && page !== 'about'}><Hero aboutRequest={page === 'about' ? aboutTaps + 1 : 0} /></div><Shop /></>}
      <footer className="wrap">
        <SafetyNotice />
        <a className="footer-about" href="#about" onClick={() => setAboutTaps(n => n + 1)}>About the platform</a>
      </footer>
      <StickmanDancer />
    </>
  );
}
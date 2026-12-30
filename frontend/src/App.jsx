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

const SOON = { ideas: 'New products', mine: 'My orders', trace: 'Trace a batch' };

export default function App() {
  const [user, setUser] = useState(null);
  const [page, setPage] = useState(location.hash.slice(1) || 'order');
  const [menu, setMenu] = useState(false);

  useEffect(() => {
    const onHash = () => { setPage(location.hash.slice(1) || 'order'); setMenu(false); };
    addEventListener('hashchange', onHash);
    if (localStorage.getItem('av-token')) {
      api('/auth/me').then(d => setUser(d.user)).catch(e => { if (e.status === 401) localStorage.removeItem('av-token'); });
    }
    return () => removeEventListener('hashchange', onHash);
  }, []);

  const staff = user && user.role !== 'customer';
  const done = u => { setUser(u); location.hash = u.role === 'customer' ? 'order' : 'dashboard'; };
  const logout = () => { localStorage.removeItem('av-token'); setUser(null); location.hash = 'order'; };
  const link = (id, label) => <a href={`#${id}`} className={page === id ? 'active on' : ''} aria-current={page === id ? 'page' : undefined}>{label}</a>;

  return (
    <>
      <div className="topbar">
        <a className="brand" href="#order"><img src="/images/African Veggies Origin Logo.png" alt="African Veggies" style={{ height: 60, borderRadius: 15 }} /></a>
        {/* The menu is only hidden, never removed, so the music keeps playing. */}
        <nav id="site-menu" className="wrap" aria-label="Sections" data-open={menu} onClick={e => { if (e.target.closest('a')) setMenu(false); }}>
          {link('order', 'Order')}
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
      {['login', 'signup', 'reset'].includes(page) && !user ? <Login key={page} mode={page} onDone={done} />
        : page === 'dashboard' && staff ? <Dashboard user={user} />
        : page === 'mine' ? (user ? <MyOrders /> : <Login key="login" mode="login" onDone={done} />)
        : page === 'ideas' ? <NewProducts user={user} />
        : page === 'trace' || page.startsWith('trace/') ? <Trace code={page.slice(6)} />
        : SOON[page] ? <main className="wrap" id="view"><h1>{SOON[page]}</h1><p>This page is coming soon.</p></main>
        : <><Hero /><Shop /></>}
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
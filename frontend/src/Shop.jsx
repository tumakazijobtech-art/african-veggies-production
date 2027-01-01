import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { api, getCatalogue } from './api.js';
import { batchCode } from './batchCode.js';
import Slider from './Slider.jsx';
import { VEG } from './vegContent.js';
import './Shop.css';
import './Availability.css';
import './cart.css';
import './VegCard.css';
import PickupPicker, { sameArea } from './PickupPicker.jsx';
import PickupDetails from './PickupDetails.jsx';
import StepBar from './StepBar.jsx';
import Receipt, { loadReceipt, saveReceipt } from './Receipt.jsx';
import ChangeArea from './ChangeArea.jsx';
import FavouritePrompt from './FavouritePrompt.jsx';
import { hasItems, savedOrder as saved } from './order.js';
import { outletPhoto } from './outletPhoto.js';
import { payForOrder } from './pay.js';
import { checkOutlet, mostAnywhere, qtyAt } from './stockCheck.js';

const GALLERY = {
  managu: ['managu-1.jpeg', 'managu-2.jpeg', 'managu-3.jpeg'],
  terere: ['terere-1.jpeg', 'terere-2.jpeg', 'terere-3.jpeg'],
  saget: ['saget-1.jpeg', 'saget-2.jpg', 'saget-3.jpeg'],
  kunde: ['kunde-1.jpeg', 'kunde-2.jpeg', 'kunde-3.jpeg'],
  mrenda: ['mrenda-1.jpeg', 'mrenda-2.jpeg', 'mrenda-3.jpeg']
};
const COLOURS = { managu: '#2f6b3a', terere: '#8a3b5c', saget: '#6b8f23', kunde: '#4f7d1f', mrenda: '#1f6f5c' };

const STEPS = ['Vegetables', 'Sign in', 'Pickup', 'Pay'];
// The order is kept while the visitor is away on the sign-in page.

// Customers are not asked for an email, but Paystack needs one to start a payment.
const PAYMENT_EMAIL = 'pandorasboxafrica@gmail.com';

// Shown in turn each time a vegetable goes into the cart.
const CHEERS = ['Great choice!', 'Nice one, comrade!', 'Your plate just got greener!', 'Good pick!'];

// Inline, so the site's other styles cannot make the pop-up bigger.
const CHEER_STYLE = {
  all: 'initial', position: 'fixed', top: 12, left: '50%', transform: 'translateX(-50%)', zIndex: 2147483000,
  width: 'max-content', maxWidth: 'calc(100vw - 32px)', padding: '6px 14px', borderRadius: 999,
  background: '#4a1d3d', color: '#fff', font: '600 14px/1.4 system-ui, sans-serif', textAlign: 'center',
  boxShadow: '0 3px 10px rgba(0,0,0,.2)', pointerEvents: 'none'
};

export default function Shop() {
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [me, setMe] = useState(null); // the signed-in customer, with where they live
  const homeArea = me?.area ?? '';
  useEffect(() => {
    // If this fails, every area is shown, as before.
    try { if (localStorage.getItem('av-token')) api('/auth/me').then(d => setMe(d.user)).catch(() => {}); } catch { /* storage blocked */ }
  }, []);
  const [minOrder, setMinOrder] = useState(0); // set by the admin; 0 = none
  const [outletId, setOutletId] = useState(() => saved().outletId ?? '');
  const [basket, setBasket] = useState(() => saved().basket ?? {}); // productId -> quantity
  const [note, setNote] = useState(() => saved().note ?? '');
  // Soaking is the default. Each vegetable's choice is remembered on this device.
  const [soak, setSoak] = useState(() => { try { return JSON.parse(localStorage.getItem('av-soak')) ?? {}; } catch { return {}; } }); // productId -> false if kept dry
  const soaked = id => soak[id] !== false;
  useEffect(() => {
    try { localStorage.setItem('av-soak', JSON.stringify(soak)); } catch { /* storage blocked */ }
  }, [soak]);
  const [step, setStep] = useState(() => saved().step ?? 1); // 1 vegetables, 3 pickup, 4 pay
  const [pickup, setPickup] = useState(() => saved().pickup ?? '');
  // The favourite is remembered on this device.
  const [favourite, setFavourite] = useState(() => { try { return localStorage.getItem('av-favourite') ?? ''; } catch { return ''; } });
  // '' = not asked yet on this order, 'yes' = collecting at the favourite, 'no' = show the list.
  const [favAnswer, setFavAnswer] = useState(() => saved().favAnswer ?? '');
  const toggleFavourite = id => {
    setFavAnswer('no'); // no pop-up while they are still choosing from the list
    const value = favourite === id ? '' : id;
    setFavourite(value);
    try { localStorage.setItem('av-favourite', value); } catch { /* storage blocked */ }
  };
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [spot, setSpot] = useState('managu');
  const [open, setOpen] = useState(false);
  const product = useRef(null);
  const details = useRef(null);
  const [receipt, setReceipt] = useState(loadReceipt); // the order just paid for
  const [cheer, setCheer] = useState(null);
  const cheers = useRef(0);
  useEffect(() => {
    if (!cheer) return;
    const timer = setTimeout(() => setCheer(null), 4000);
    return () => clearTimeout(timer);
  }, [cheer]);
  const [search, setSearch] = useState('');
  const [hints, setHints] = useState(false);
  const [cooking, setCooking] = useState(false);
  const [turned, setTurned] = useState(false); // so the card only animates after a flip
  const [more, setMore] = useState(false);

  const scrollTo = element => {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    element?.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' });
  };
  // Show the chosen vegetable. The page scrolls up or down, whichever is needed.
  const choose = id => {
    setSpot(id);
    setCooking(false);
    setTurned(false);
    setMore(false);
    scrollTo(product.current);
  };

  // Flip the card, then bring its top into view once the new side is drawn.
  const flip = toRecipe => {
    setCooking(toRecipe);
    setTurned(true);
    requestAnimationFrame(() => scrollTo(product.current));
  };

  const load = useCallback(() => {
    setFailed(false);
    // If this fails, the server still checks the minimum before payment.
    api('/min-order').then(d => setMinOrder(d.amount ?? 0)).catch(() => {});
    // Sukuma wiki is not offered, so it is filtered out.
    getCatalogue()
      .then(d => setData({ ...d, products: d.products.filter(v => !/sukuma/i.test(`${v._id} ${v.name}`)) }))
      .catch(() => setFailed(true));
  }, []);
  useEffect(load, [load]);
  useEffect(() => {
    try { sessionStorage.setItem('av-order', JSON.stringify({ outletId, basket, note, step, pickup, favAnswer })); } catch { /* storage blocked */ }
  }, [outletId, basket, note, step, pickup, favAnswer]);

  // Before pickup, a vegetable is available if any outlet has it.
  const stock = id => mostAnywhere(data.stock, id);
  // The real number left, counted across all pickup points. At LOW or fewer it is highlighted.
  const LOW = 5;
  const leftInAll = id => data.stock.filter(s => s.productId === id && data.outlets.some(o => o._id === s.outletId)).reduce((n, s) => n + s.qty, 0);
  const stockLabel = id => {
    const n = leftInAll(id);
    const places = data.outlets.filter(o => qtyAt(data.stock, o._id, id) > 0).length;
    const where = places === 1 ? 'at 1 outlet' : `across ${places} outlets`;
    return <span className={`left-count${n <= LOW ? ' low' : ''}`}>{!n ? 'Sold out' : n <= LOW ? `Only ${n} left ${where}` : `${n} left ${where}`}</span>;
  };
  const change = (id, n) => setBasket(b => ({ ...b, [id]: Math.max(0, (b[id] ?? 0) + n) }));
  const total = data?.products.reduce((sum, p) => sum + p.price * (basket[p._id] ?? 0), 0) ?? 0;

  // How much more the cart needs. Waits for prices, so a saved step is not lost while loading.
  const short = data ? Math.max(0, minOrder - total) : 0;

  // Outlets with the whole cart come first, those in the customer's area ahead of the rest.
  const checks = Object.fromEntries((data?.outlets ?? []).map(o => [o._id, checkOutlet(data.stock, o._id, basket)]));
  const ranked = [...(data?.outlets ?? [])].sort((x, y) => checks[y._id].full - checks[x._id].full || sameArea(y.area, homeArea) - sameArea(x.area, homeArea) || checks[y._id].supplied - checks[x._id].supplied);
  // The visitor's choice, else their favourite if it has everything, else the best match.
  const outlet = data?.outlets.find(o => o._id === outletId) ?? data?.outlets.find(o => o._id === favourite && checks[o._id].full) ?? ranked[0];
  const check = outlet ? checks[outlet._id] : null;

  const productName = id => data.products.find(v => v._id === id)?.name ?? id;
  const shortText = short => short.map(l => l.has ? `only ${l.has} of your ${l.wanted} ${productName(l.productId)}` : `no ${productName(l.productId)}`).join(', ');
  const availability = o => ({ full: checks[o._id].full, text: checks[o._id].full ? 'Has everything' : `Has ${shortText(checks[o._id].short)}` });
  const favOutlet = data?.outlets.find(o => o._id === favourite);
  const favReady = !!favOutlet && checks[favOutlet._id].full;
  const atFavourite = favAnswer === 'yes' && favReady && outlet?._id === favourite;
  // Cuts the cart down only when the visitor asks for it.
  const takeAvailable = () => {
    setOutletId(outlet._id);
    setBasket(b => Object.fromEntries(Object.entries(b).map(([id, q]) => [id, Math.min(q, qtyAt(data.stock, outlet._id, id))])));
  };
  // After a move, a favourite outside the new area is dropped, so the old one is not picked again.
  const moved = user => {
    setMe(user);
    if (user.area === me.area) return;
    setOutletId(''); setFavAnswer('no');
    if (favOutlet && !sameArea(favOutlet.area, user.area)) {
      setFavourite('');
      try { localStorage.setItem('av-favourite', ''); } catch { /* storage blocked */ }
    }
  };
  // The soaking request goes at the start of the order note, so it reaches whoever packs the order.
  const toSoak = data?.products.filter(v => basket[v._id] > 0 && soaked(v._id)).map(v => v.name) ?? [];
  const soakLine = toSoak.length ? `Please soak: ${toSoak.join(', ')}.` : '';
  const orderNote = [soakLine, note.trim()].filter(Boolean).join(' ').slice(0, 300);
  // Pickup slots within opening hours (Nairobi time), up to 2 days ahead.
  // Soaked orders are placed a day in advance, so they start tomorrow. Dry orders can start today.
  const slots = outlet ? (toSoak.length ? [1, 2] : [0, 1, 2]).flatMap(ahead => {
    const date = new Date(Date.now() + ahead * 864e5).toLocaleDateString('en-CA', { timeZone: 'Africa/Nairobi' });
    return Array.from({ length: outlet.closes - outlet.opens }, (_, i) => `${date}T${String(outlet.opens + i).padStart(2, '0')}:00`)
      .filter(slot => new Date(`${slot}:00+03:00`) > Date.now());
  }) : [];
  const slot = slots.includes(pickup) ? pickup : slots[0] ?? '';
  const count = Object.values(basket).reduce((n, q) => n + q, 0);
  const p = data?.products.find(x => x._id === spot) ?? data?.products[0];
  // The vegetable flies from the + button into the cart.
  const celebrate = (item, button) => {
    setCheer({ id: cheers.current, text: `✓ ${item.name} added. ${CHEERS[cheers.current % CHEERS.length]}` });
    cheers.current += 1;
    const cart = document.querySelector('.cartbtn');
    if (!cart || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const from = button.getBoundingClientRect(), to = cart.getBoundingClientRect();
    // A plain round picture: no frame or shadow, and a broken file shows no icon.
    const dot = document.createElement('div');
    dot.className = 'fly-veg';
    dot.setAttribute('aria-hidden', 'true');
    const photo = item.photos?.[0] ?? `/images/${GALLERY[item._id]?.[0]}`;
    dot.style.backgroundImage = `url("${encodeURI(photo)}")`;
    dot.style.left = `${from.left + from.width / 2 - 28}px`;
    dot.style.top = `${from.top + from.height / 2 - 28}px`;
    document.body.append(dot);
    const x = to.left + to.width / 2 - (from.left + from.width / 2), y = to.top + to.height / 2 - (from.top + from.height / 2);
    const colour = COLOURS[item._id] ?? '#2f6b3a';
    // A short-lived piece of decoration that removes itself.
    const spark = (left, top, style, frames, options, text = '') => {
      const bit = document.createElement('div');
      bit.setAttribute('aria-hidden', 'true');
      bit.textContent = text;
      Object.assign(bit.style, { position: 'fixed', left: `${left}px`, top: `${top}px`, zIndex: 2147483000, pointerEvents: 'none', ...style });
      document.body.append(bit);
      bit.animate(frames, { fill: 'both', easing: 'ease-out', ...options }).onfinish = () => bit.remove();
      setTimeout(() => bit.remove(), (options.delay ?? 0) + options.duration + 300); // backup
    };
    const leaf = { width: '12px', height: '12px', borderRadius: '100% 0 100% 0', background: colour };
    // Leaves thrown outwards from one point.
    const burst = (cx, cy, count, reach) => {
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * 2 * Math.PI;
        spark(cx - 6, cy - 6, leaf, [
          { transform: 'translate(0, 0) rotate(0deg) scale(1)', opacity: 1 },
          { transform: `translate(${Math.cos(angle) * reach}px, ${Math.sin(angle) * reach}px) rotate(270deg) scale(.4)`, opacity: 0 }
        ], { duration: 500 });
      }
    };
    // Where the picture is along its arc, from 0 (the button) to 1 (the cart).
    const along = t => [x * t, y * t - 140 * 4 * t * (1 - t)];
    burst(from.left + from.width / 2, from.top + from.height / 2, 6, 34);
    const flight = dot.animate(Array.from({ length: 11 }, (_, i) => {
      const t = i / 10, [dx, dy] = along(t);
      return { transform: `translate(${dx}px, ${dy}px) rotate(${t * 720}deg) scale(${t < .3 ? 1 + t : 1.3 - (t - .3) * 1.5})`, opacity: 1 };
    }), { duration: 850, easing: 'cubic-bezier(.45, .05, .55, .95)', fill: 'forwards' }); // forwards: it never jumps back
    // The trail behind the picture.
    for (let i = 1; i <= 6; i++) {
      const [dx, dy] = along(i / 7);
      spark(from.left + from.width / 2 + dx - 6, from.top + from.height / 2 + dy - 6, { ...leaf, opacity: '0' }, [
        { transform: 'translate(0, 0) rotate(0deg) scale(1)', opacity: .9 },
        { transform: 'translate(0, 22px) rotate(160deg) scale(.3)', opacity: 0 }
      ], { duration: 450, delay: i * 100, fill: 'forwards' });
    }
    const land = () => {
      if (!dot.isConnected) return;
      dot.remove();
      const cx = to.left + to.width / 2, cy = to.top + to.height / 2;
      cart.animate([
        { transform: 'scale(1) rotate(0deg)' }, { transform: 'scale(1.25) rotate(-8deg)' }, { transform: 'scale(.92) rotate(7deg)' },
        { transform: 'scale(1.08) rotate(-3deg)' }, { transform: 'scale(1) rotate(0deg)' }
      ], 500);
      burst(cx, cy, 10, 55);
      spark(cx - 16, to.top - 20, { font: '700 20px system-ui, sans-serif', color: colour, textShadow: '0 0 4px #fff, 0 0 4px #fff' }, [
        { transform: 'translateY(0) scale(.6)', opacity: 1 },
        { transform: 'translateY(-36px) scale(1.2)', opacity: 0 }
      ], { duration: 700 }, '+1');
    };
    flight.onfinish = land;
    setTimeout(land, 1200); // backup, so nothing is ever left on the page
  };
  const stepper = item => {
    const qty = basket[item._id] ?? 0;
    return (
      <div className="qty">
        <button type="button" className="alt" data-sound="remove" onClick={() => change(item._id, -1)} disabled={!qty} aria-label={`Fewer ${item.name}`}>−</button>
        <output>{qty}</output>
        <button type="button" className="alt" data-sound="add" onClick={e => { change(item._id, 1); celebrate(item, e.currentTarget); }} disabled={qty >= stock(item._id)} aria-label={`More ${item.name}`}>+</button>
      </div>
    );
  };
  // Vegetables are sold dry. Once one is in the cart, the customer picks soaked (the default) or dry.
  // `where` keeps the card, tile and cart buttons in separate radio groups.
  const soakChoice = (item, where) => (basket[item._id] ?? 0) > 0 && (
    <div role="radiogroup" aria-label={`Soak ${item.name}?`} style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '4px 12px', margin: '6px 0', fontSize: 14 }}>
      {[[true, 'Soak it for me'], [false, 'Keep it dry']].map(([value, text]) => (
        <label key={text} style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 4, margin: 0, cursor: 'pointer' }}>
          <input type="radio" name={`soak-${where}-${item._id}`} checked={soaked(item._id) === value} style={{ width: 16, height: 16, margin: 0, flex: 'none' }}
            onChange={() => setSoak(s => ({ ...s, [item._id]: value }))} />
          <span>{soaked(item._id) === value ? '✓ ' : ''}{text}</span>
        </label>
      ))}
      {where === 'card' && soaked(item._id) && <small style={{ flexBasis: '100%', textAlign: 'center' }}>Soaked orders are collected from tomorrow.</small>}
    </div>
  );
  const info = p ? VEG[p._id] : null;
  const video = p?.video ?? info?.video;
  let signedIn = false;
  try { signedIn = !!localStorage.getItem('av-token'); } catch { /* storage blocked */ }
  // Payment is only offered when the chosen outlet has the whole cart.
  const current = signedIn && count && !short ? (step === 4 && !check?.full ? 3 : step) : 1;
  const show = n => { setStep(n); setOpen(false); setStatus('');
    if (n === 1) setFavAnswer('');
    if (n > 1 && hasItems()) window.dispatchEvent(new Event('av-collapse-hero'));
    // Scroll after the new step is drawn, so the position is right.
    requestAnimationFrame(() => scrollTo(document.getElementById('view')));
  };
  // Each step forward is added to the browser history, so the phone's back button works.
  const go = n => {
    history.replaceState({ ...history.state, avStep: current }, '');
    history.pushState({ avStep: n, prev: current }, '');
    show(n);
  };
  const back = to => {
    if (history.state?.avStep === current && history.state.prev === to) return history.back();
    if (history.state?.avStep) history.replaceState({ avStep: to }, '');
    show(to);
  };
  useEffect(() => {
    // Returning from sign-in or a refresh: put Vegetables behind the current step.
    if (current > 1 && !history.state?.avStep) {
      history.replaceState({ avStep: 1 }, '');
      history.pushState({ avStep: current, prev: 1 }, '');
    }
    const onPop = e => { if (e.state?.avStep) show(e.state.avStep); };
    addEventListener('popstate', onPop);
    return () => removeEventListener('popstate', onPop);
  }, []);
  const next = () => {
    window.dispatchEvent(new Event('av-collapse-hero'));
    if (signedIn) return go(3);
    // Saved now, so the visitor returns to the pickup step after signing in.
    try { sessionStorage.setItem('av-order', JSON.stringify({ outletId, basket, note, step: 3 })); } catch { /* storage blocked */ }
    location.hash = 'login';
  };
  const closeReceipt = () => {
    saveReceipt(null); setReceipt(null);
    window.dispatchEvent(new Event('av-show-hero'));
  };
  const pay = async e => {
    e.preventDefault();
    setBusy(true); setStatus('');
    try {
      const items = Object.fromEntries(Object.entries(basket).filter(([, q]) => q > 0));
      const result = await payForOrder({ outletId: outlet._id, items, soak: Object.keys(items).filter(soaked), note: orderNote, email: PAYMENT_EMAIL, pickupAt: new Date(`${slot}:00+03:00`).toISOString() });
      if (result.paid) {
        // Taken before the cart is emptied.
        const paid = {
          code: result.pickupCode, number: result.reference?.slice(-6), paidAt: Date.now(),
          items: data.products.filter(v => items[v._id]).map(v => ({ name: soaked(v._id) ? `${v.name} (soaked)` : v.name, qty: items[v._id], price: v.price })),
          total, outlet: outlet.name, location: outlet.location, phone: outlet.phone,
          pickupAt: new Date(`${slot}:00+03:00`).toISOString()
        };
        saveReceipt(paid); setReceipt(paid);
        setBasket({}); setNote(''); setStep(1); setFavAnswer('');
        requestAnimationFrame(() => scrollTo(document.getElementById('view')));
        load();
      } else setStatus(result.cancelled ? 'Payment cancelled. Your cart is saved.' : 'Payment is not confirmed yet. Check My orders shortly.');
    } catch (err) { setStatus(err.message); load(); } // fresh stock figures, in case something sold out
    setBusy(false);
  };
  const matches = data?.products.filter(v => `${v.name} ${v.english}`.toLowerCase().includes(search.trim().toLowerCase())) ?? [];
  // Enter or the search button goes to the best match.
  const findVeg = e => {
    e.preventDefault();
    const term = search.trim().toLowerCase();
    if (!term || !matches.length) return;
    const names = v => [v.name, v.english].map(t => String(t ?? '').toLowerCase());
    const hit = matches.find(v => names(v).includes(term)) ?? matches.find(v => names(v).some(t => t.startsWith(term))) ?? matches[0];
    e.currentTarget.querySelector('input').blur(); // closes the phone keyboard
    setSearch('');
    requestAnimationFrame(() => choose(hit._id));
  };
  // Batch records for this vegetable. Expected: data.batches = [{ _id, productId, outletId, date, farm }]
  const batches = data?.batches?.filter(b => b.productId === p?._id) ?? [];
  const outletName = id => data.outlets.find(o => o._id === id)?.name ?? 'Pickup outlet';
  const day = value => new Date(value).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  const photo = item => <img src={item.photos?.[0] ?? `/images/${GALLERY[item._id]?.[0]}`} alt={item.name} />;

  if (receipt) return (
    <main className="wrap" id="view">
      <Receipt receipt={receipt} onDone={closeReceipt} onOrders={() => { closeReceipt(); location.hash = 'mine'; }} />
    </main>
  );

  // The payment step is short, so it is made screen-high to let it reach the top.
  return (
    <main className="wrap" id="view" style={{ scrollMarginTop: 80, minHeight: current === 4 ? '100svh' : undefined }}>
      {failed && <p role="alert">We could not load the vegetables. <button onClick={load}>Try again</button></p>}
      {!data && !failed && <p role="status">Loading vegetables. This can take a minute.</p>}
      {p && (
        <>
          <ol className="order-steps" aria-label="Order steps">
            {STEPS.map((step, i) => <li key={step} aria-current={i + 1 === current ? 'step' : undefined}><span>{i + 1 < current ? '✓' : i + 1}</span>{step}</li>)}
          </ol>
          {current === 1 && (<>
          <h1>What would you like & by how much?</h1>
          {!outlet && <p className="muted">No pickup points are open yet. Please check back soon.</p>}
<div className="search-wrap"
  onFocus={e => { if (e.target.tagName === 'INPUT') setHints(true); }}
  onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setHints(false); }}
  onKeyDown={e => { if (e.key === 'Escape') setHints(false); }}>
  <form className="veg-search" role="search" onSubmit={findVeg}>
    <input type="search" enterKeyHint="search" autoComplete="off" value={search} aria-label="Search vegetables" placeholder="Search vegetables"
      onChange={e => { setSearch(e.target.value); setHints(true); }} />
    {search && <button type="button" aria-label="Clear search" onClick={() => setSearch('')}>×</button>}
    <button type="submit" className="go" aria-label="Search">
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" />
      </svg>
    </button>
  </form>
  {hints && matches.some(v => stock(v._id) > 0) && (
    <ul className="search-hints" aria-label="Available vegetables">
      {matches.filter(v => stock(v._id) > 0).map(v => (
        <li key={v._id}>
<button type="button" onMouseDown={e => e.preventDefault()}
  onClick={() => { setSearch(''); setHints(false); document.activeElement?.blur(); choose(v._id); }}>
  <span>{v.name} <small>{v.english}</small></span>
  <small className="hint-value">
    {[`KSh ${v.price} per ${v.unit}`,
      v.serves ? `Feeds about ${v.serves}` : VEG[v._id]?.serves
    ].filter(Boolean).join(' · ')}
  </small>
</button>
        </li>
      ))}
    </ul>
  )}
</div>
{search.trim() && !matches.length && <p className="search-none" role="status">No vegetable matches that search. Check the spelling or try another name.</p>}
          <article ref={product} className="product-card">
            <div className="veg-flip">
              {cooking && info ? (
                <section key="cook" className="veg-side veg-recipe turning" aria-label={`Cooking ${p.name}`}>
                  <p className="kicker">From our kitchen</p>
                  <h3>Cooking {p.name}</h3>
                  {video ? (
                    <iframe className="video-box" src={`https://www.youtube-nocookie.com/embed/${video}`} title={`How to cook ${p.name}`} allow="encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
                  ) : <div className="video-box">Video lesson coming soon</div>}
                  <ol className="steps">{info.steps?.map(step => <li key={step}><span>{step}</span></li>)}</ol>
                  <p className="tip">{info.tip}</p>
                  <button type="button" className="pill" onClick={() => flip(false)}>Back to the picture</button>
                </section>
              ) : (
                <div key="picture" className={`veg-side${turned ? ' turning' : ''}`}>
                  <Slider key={p._id} name={p.name} files={p.photos?.length ? p.photos : GALLERY[p._id]} />
                  {info && <button type="button" className="pill cook-open" onClick={() => flip(true)}>How to cook {p.name}</button>}
                </div>
              )}
            </div>
            <div>
              <h2>{p.name}</h2>
              <div className="muted">{p.english}</div>
              <div className="price-badge"><strong>KSh {p.price}</strong> per {p.unit}</div>
              {stepper(p)}
              {soakChoice(p, 'card')}
              <div className="stock-line">
                {stockLabel(p._id)}
                {stock(p._id) > 0 && stock(p._id) < leftInAll(p._id) && <small> Up to {stock(p._id)} from one outlet</small>}
              </div>
              {info && (
                <>
                  <dl className="facts">
                    <div><dt>Taste</dt><dd>{info.taste}</dd></div>
                    {(p.serves || info.serves) && <div><dt>One {p.unit}</dt><dd>{p.serves ? `Feeds about ${p.serves} ${p.serves === 1 ? 'person' : 'people'}` : info.serves}</dd></div>}
                  </dl>
                  <div className="learn">
                    <button type="button" aria-expanded={more} onClick={() => setMore(!more)}>Learn more {more ? '−' : '+'}</button>
                    {more && (batches.length ? (
                      <ul className="batches">
                        {batches.map(b => (
                          <li key={b._id}>
                            <strong>{outletName(b.outletId)}:</strong>
                            <div>{day(b.date)}, {b.farm}</div>
                            <a href={`#trace/${batchCode(b._id)}`}>Trace this batch</a>
                          </li>
                        ))}
                      </ul>
                    ) : <p>No batch records to show yet.</p>)}
                  </div>
                </>
              )}
            </div>
          </article>

          <div className="picker">
            <div className="thumbs" role="group" aria-label="Choose vegetables">
              {matches.map(v => (
                <div key={v._id} className={`chip${v._id === p._id ? ' on' : ''}${stock(v._id) ? '' : ' out'}`}>
                  <button type="button" className="pickveg" data-sound="select" aria-pressed={v._id === p._id} onClick={() => choose(v._id)}>
                    <span className="thumb">{photo(v)}</span><span>{v.name}</span>
                    <small>KSh {v.price}</small>
                    {stockLabel(v._id)}
                  </button>
                  {stepper(v)}
                  {soakChoice(v, 'tile')}
                </div>
              ))}
              {!matches.length && <p className="muted">No vegetable matches that search.</p>}
            </div>
          </div>
          <label className="instructions">Special instructions (optional)
            <textarea rows="3" maxLength={300 - (soakLine ? soakLine.length + 1 : 0)} value={note} placeholder="e.g. Young tender leaves, please" onChange={e => setNote(e.target.value)} />
          </label>
          {short > 0 && <p role="status">{count ? <>Add <strong>KSh {short.toLocaleString('en-KE')}</strong> more to continue. </> : null}The minimum order is KSh {minOrder.toLocaleString('en-KE')}.</p>}
          <button type="button" className="next-step" disabled={!count || !outlet || short > 0} onClick={next}>{signedIn ? 'Next: pickup' : 'Next: sign up or log in'}</button>
          </>)}
          {current === 3 && outlet && (<>
            {me && <ChangeArea user={me} onSaved={moved} />}
            {favReady && !favAnswer && (
              <FavouritePrompt outlet={favOutlet}
                onYes={() => { setOutletId(favOutlet._id); setFavAnswer('yes'); }}
                onNo={() => setFavAnswer('no')} />
            )}
            {atFavourite ? (
              <p>Collecting at your favourite, <strong>{outlet.name}</strong>. <button type="button" onClick={() => setFavAnswer('no')}>Change pickup point</button></p>
            ) : (<>
              {favOutlet && !favReady && <p role="status">Your favourite, {favOutlet.name}, does not have your whole cart today.</p>}
              {!ranked.some(o => checks[o._id].full) && <p role="status">No single pickup point has your whole cart. The closest matches are listed first.</p>}
              <PickupPicker key={homeArea} outlets={ranked} selected={outlet._id} favourite={favourite} availability={availability} homeArea={homeArea} onFavourite={toggleFavourite}
                onSelect={id => { setOutletId(id); requestAnimationFrame(() => scrollTo(details.current)); }} />
            </>)}
            <div ref={details} className="pickup-details">
              {toSoak.length > 0 && <p role="status">Soaked vegetables are ordered a day ahead, so pickup starts tomorrow. To collect today, go back and choose “Keep it dry” for {toSoak.join(', ')}.</p>}
              {!check.full && (
                <div className="card stock-warning" role="alert">
                  <p><strong>{outlet.name}</strong> has {shortText(check.short)}.</p>
                  <p>Choose another pickup point, or take what this one has.</p>
                  <button type="button" disabled={!check.supplied} onClick={takeAvailable}>Take what’s available</button>
                </div>
              )}
              <PickupDetails key={outlet._id} outlet={outlet} photo={outletPhoto(outlet)} slots={slots} selected={slot}
                formatDay={day} disabled={!check.full}
                onPickTime={time => { setPickup(time); setOutletId(outlet._id); go(4); }} />
            </div>
            <StepBar onBack={() => back(1)}>{count} {count === 1 ? 'item' : 'items'}, KSh {total.toLocaleString('en-KE')}</StepBar>
          </>)}
          {current === 4 && outlet && (
            <form id="pay-form" className="card narrow" onSubmit={pay}>
              <h2>Check your order and pay</h2>
              {data.products.filter(v => basket[v._id]).map(v => <p className="line" key={v._id}><span>{basket[v._id]} × {v.name}{soaked(v._id) ? ' (soaked)' : ' (dry)'}</span><span>KSh {v.price * basket[v._id]}</span></p>)}
              <p className="line"><strong>Total</strong><strong>KSh {total.toLocaleString('en-KE')}</strong></p>
              <p><strong>Pickup:</strong> {outlet.name}, {slot ? `${day(`${slot}:00+03:00`)} at ${slot.slice(11)}` : 'choose a time'}</p>
              <p>Next: approve the payment, get your pickup code by SMS, then collect.</p>
              <StepBar onBack={() => back(3)}><button form="pay-form" disabled={busy || !slot}>{busy ? 'Please wait' : `Pay KSh ${total.toLocaleString('en-KE')}`}</button></StepBar>
            </form>
          )}
          {status && <p role="status">{status}</p>}
          {cheer && createPortal(<div key={cheer.id} style={CHEER_STYLE} role="status">{cheer.text}</div>, document.body)}
          {current === 1 && <div className="fab">
            {open && (
              <section className="cartpanel" aria-label="Your cart">
                <h3>Your cart</h3>
                {count ? <ul>{data.products.filter(v => basket[v._id]).map(v => <Fragment key={v._id}><li><span>{v.name}</span>{stepper(v)}</li><li>{soakChoice(v, 'cart')}</li></Fragment>)}</ul> : <p className="muted">Nothing yet. Tap + on a vegetable.</p>}
                {count > 0 && short > 0 && <p className="muted">Add KSh {short.toLocaleString('en-KE')} more to continue.</p>}
                {count > 0 && <button type="button" disabled={short > 0} onClick={next}>Next</button>}
              </section>
            )}
            <button type="button" className="cartbtn" aria-expanded={open} onClick={() => setOpen(!open)}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M3 4h2l2.4 11h10.2L20 7H6.2" /><circle cx="9" cy="19.5" r="1.3" /><circle cx="17" cy="19.5" r="1.3" /></svg> <span>{count} · KSh {total.toLocaleString('en-KE')}</span></button>
          </div>}
        </>
      )}
    </main>
  );
}
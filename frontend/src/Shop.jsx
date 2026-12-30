import { useCallback, useEffect, useRef, useState } from 'react';
import { getCatalogue } from './api.js';
import Slider from './Slider.jsx';
import { VEG } from './vegContent.js';
import './Shop.css';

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
const saved = () => { try { return JSON.parse(sessionStorage.getItem('av-order')) ?? {}; } catch { return {}; } };

export default function Shop() {
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [outletId, setOutletId] = useState(() => saved().outletId ?? '');
  const [basket, setBasket] = useState(() => saved().basket ?? {}); // productId -> quantity
  const [note, setNote] = useState(() => saved().note ?? '');
  const [soon, setSoon] = useState(false);
  const [spot, setSpot] = useState('managu');
  const [open, setOpen] = useState(false);
  const product = useRef(null);
  const [search, setSearch] = useState('');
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

  const load = useCallback(() => {
    setFailed(false);
    // Sukuma wiki is not offered, so it is filtered out.
    getCatalogue()
      .then(d => setData({ ...d, products: d.products.filter(v => !/sukuma/i.test(`${v._id} ${v.name}`)) }))
      .catch(() => setFailed(true));
  }, []);
  useEffect(load, [load]);
  useEffect(() => {
    try { sessionStorage.setItem('av-order', JSON.stringify({ outletId, basket, note })); } catch { /* storage blocked */ }
  }, [outletId, basket, note]);

  const outlet = data?.outlets.find(o => o._id === outletId) ?? data?.outlets[0];
  const stock = id => data.stock.find(s => s.productId === id && s.outletId === outlet?._id)?.qty ?? 0;
  const change = (id, n) => setBasket(b => ({ ...b, [id]: Math.max(0, (b[id] ?? 0) + n) }));
  const total = data?.products.reduce((sum, p) => sum + p.price * (basket[p._id] ?? 0), 0) ?? 0;

  const count = Object.values(basket).reduce((n, q) => n + q, 0);
  const p = data?.products.find(x => x._id === spot) ?? data?.products[0];
  const stepper = item => {
    const qty = basket[item._id] ?? 0;
    return (
      <div className="qty">
        <button type="button" className="alt" data-sound="remove" onClick={() => change(item._id, -1)} disabled={!qty} aria-label={`Fewer ${item.name}`}>−</button>
        <output>{qty}</output>
        <button type="button" className="alt" data-sound="add" onClick={() => change(item._id, 1)} disabled={qty >= stock(item._id)} aria-label={`More ${item.name}`}>+</button>
      </div>
    );
  };
  const info = p ? VEG[p._id] : null;
  let signedIn = false;
  try { signedIn = !!localStorage.getItem('av-token'); } catch { /* storage blocked */ }
  const next = () => { if (signedIn) setSoon(true); else location.hash = 'login'; };
  const matches = data?.products.filter(v => `${v.name} ${v.english}`.toLowerCase().includes(search.trim().toLowerCase())) ?? [];
  // Batch records for this vegetable. Expected: data.batches = [{ _id, productId, outletId, date, farm }]
  const batches = data?.batches?.filter(b => b.productId === p?._id) ?? [];
  const outletName = id => data.outlets.find(o => o._id === id)?.name ?? 'Pickup outlet';
  const day = value => new Date(value).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  const photo = item => <img src={`/images/${GALLERY[item._id]?.[0]}`} alt={item.name} />;

  return (
    <main className="wrap" id="view">
      {failed && <p role="alert">We could not load the vegetables. <button onClick={load}>Try again</button></p>}
      {!data && !failed && <p role="status">Loading vegetables. This can take a minute.</p>}
      {p && (
        <>
          <ol className="order-steps" aria-label="Order steps">
            {STEPS.map((step, i) => <li key={step} aria-current={i === 0 ? 'step' : undefined}><span>{i + 1}</span>{step}</li>)}
          </ol>
          <h1>What would you like, and how much?</h1>
          {outlet ? (
            <label className="card outlet">Collect from
              <select value={outlet._id} onChange={e => { setOutletId(e.target.value); setBasket({}); }}>
                {data.outlets.map(o => <option key={o._id} value={o._id}>{o.name}, {o.area}</option>)}
              </select>
              <small>{outlet.location}. Call <a href={`tel:${outlet.phone}`}>{outlet.phone}</a></small>
            </label>
          ) : <p className="muted">No pickup outlets are open yet. Please check back soon.</p>}
          <label className="search">Search vegetables
            <input type="search" value={search} placeholder="e.g. terere, spider plant" onChange={e => setSearch(e.target.value)} />
          </label>
          <article ref={product} className="product-card">
            <div className="veg-flip">
              {cooking && info ? (
                <section key="cook" className="veg-side veg-recipe turning" aria-label={`Cooking ${p.name}`}>
                  <p className="kicker">From our kitchen</p>
                  <h3>Cooking {p.name}</h3>
                  {info.video ? (
                    <iframe className="video-box" src={`https://www.youtube-nocookie.com/embed/${info.video}`} title={`How to cook ${p.name}`} allow="encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
                  ) : <div className="video-box">Video lesson coming soon</div>}
                  <ol className="steps">{info.steps?.map(step => <li key={step}><span>{step}</span></li>)}</ol>
                  <p className="tip">{info.tip}</p>
                  <button type="button" className="pill" onClick={() => setCooking(false)}>Back to the picture</button>
                </section>
              ) : (
                <div key="picture" className={`veg-side${turned ? ' turning' : ''}`}>
                  <Slider key={p._id} name={p.name} files={GALLERY[p._id]} />
                  {info && <button type="button" className="pill cook-open" onClick={() => { setCooking(true); setTurned(true); }}>How to cook {p.name}</button>}
                </div>
              )}
            </div>
            <div>
              <h2>{p.name}</h2>
              <div className="muted">{p.english}</div>
              <div className="price-badge"><strong>KSh {p.price}</strong> per {p.unit}</div>
              {stepper(p)}
              {!stock(p._id) && <div className="muted">Sold out</div>}
              {info && (
                <>
                  <dl className="facts">
                    <div><dt>Taste</dt><dd>{info.taste}</dd></div>
                    {info.serves && <div><dt>One {p.unit}</dt><dd>{info.serves}</dd></div>}
                  </dl>
                  <div className="learn">
                    <button type="button" aria-expanded={more} onClick={() => setMore(!more)}>Learn more {more ? '−' : '+'}</button>
                    {more && (batches.length ? (
                      <ul className="batches">
                        {batches.map(b => (
                          <li key={b._id}>
                            <strong>{outletName(b.outletId)}:</strong>
                            <div>{day(b.date)}, {b.farm}</div>
                            <a href="#trace">Trace this batch</a>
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
                    <small>{stock(v._id) ? `KSh ${v.price}` : 'Sold out'}</small>
                  </button>
                  {stepper(v)}
                </div>
              ))}
              {!matches.length && <p className="muted">No vegetable matches that search.</p>}
            </div>
          </div>
          <label className="instructions">Special instructions (optional)
            <textarea rows="3" maxLength="300" value={note} placeholder="e.g. Young tender leaves, please" onChange={e => setNote(e.target.value)} />
          </label>
          <button type="button" className="next-step" disabled={!count} onClick={next}>{signedIn ? 'Next: pickup' : 'Next: sign up or log in'}</button>
          {soon && <p role="status">Pickup and payment are coming soon. Your vegetables are still in your cart.</p>}
          <div className="fab">
            {open && (
              <section className="cartpanel" aria-label="Your cart">
                <h3>Your cart</h3>
                {count ? <ul>{data.products.filter(v => basket[v._id]).map(v => <li key={v._id}><span>{v.name}</span>{stepper(v)}</li>)}</ul> : <p className="muted">Nothing yet. Tap + on a vegetable.</p>}
              </section>
            )}
            <button type="button" className="cartbtn" aria-expanded={open} onClick={() => setOpen(!open)}>🛒 <span>{count} · KSh {total.toLocaleString('en-KE')}</span></button>
          </div>
        </>
      )}
    </main>
  );
}
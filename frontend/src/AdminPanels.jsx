import { useCallback, useEffect, useState } from 'react';
import { api, getCatalogue } from './api.js';
import { outletPhoto } from './outletPhoto.js';
import PaymentSwitch from './PaymentSwitch.jsx';

const money = n => `KSh ${(n ?? 0).toLocaleString('en-KE')}`;
const values = e => { e.preventDefault(); return Object.fromEntries(new FormData(e.currentTarget)); };
const Table = ({ heads, children }) => (
  <div className="card table"><table><thead><tr>{heads.map(h => <th key={h}>{h}</th>)}</tr></thead><tbody>{children}</tbody></table></div>
);
const Pick = ({ label, name, options }) => (
  <label>{label}<select name={name} required>{options.map(([v, t = v]) => <option key={v} value={v}>{t}</option>)}</select></label>
);

function PriceRow({ p, run }) {
  const [form, setForm] = useState({ wholesale: p.wholesale, price: p.price, active: p.active });
  const input = key => <input type="number" min="1" aria-label={`${key} for ${p.name}`} value={form[key]} onChange={e => setForm({ ...form, [key]: e.target.value })} />;
  return (
    <tr><td>{p.name}</td><td>{input('wholesale')}</td><td>{input('price')}</td><td>{money(form.price - form.wholesale)}</td>
      <td><input type="checkbox" aria-label={`${p.name} on sale`} checked={form.active} onChange={e => setForm({ ...form, active: e.target.checked })} /></td>
      <td><button type="button" onClick={() => run(() => api(`/admin/products/${p._id}`, form, 'PUT'))}>Save</button></td></tr>
  );
}

// Stock on sale now, and how many people one bunch feeds.
function ServesRow({ p, split, run }) {
  // null while the stock figures are loading.
  const left = split && split.reduce((n, [, qty]) => n + qty, 0);
  const [serves, setServes] = useState(p.serves ?? '');
  return (
    <tr><td>{p.name}</td>
      <td>{left === null ? '…' : !left ? <strong>Sold out</strong> : left <= 5 ? <strong>Only {left} left</strong> : `${left} left`}
        {split?.map(([name, qty]) => <div key={name}><small>{name}: {qty}</small></div>)}
      </td>
      <td><input type="number" min="1" max="20" aria-label={`People one bunch of ${p.name} feeds`} value={serves} onChange={e => setServes(e.target.value)} /></td>
      <td><button type="button" onClick={() => run(() => api(`/admin/products/${p._id}/serves`, { serves }, 'PUT'))}>Save</button></td></tr>
  );
}

function PhotoRow({ p, run }) {
  const save = e => {
    e.preventDefault();
    const photos = [...new FormData(e.currentTarget).values()].map(v => v.trim()).filter(Boolean);
    run(() => api(`/admin/products/${p._id}/photos`, { photos }, 'PUT'));
  };
  return (
    <form className="admin-grid" onSubmit={save}>
      <strong>{p.name}</strong>
      {[0, 1, 2].map(i => (
        <label key={i}>Picture {i + 1}
          <input name={`photo${i}`} type="url" placeholder="https://i.ibb.co/…" defaultValue={p.photos?.[i] ?? ''} />
          {p.photos?.[i] && <img src={p.photos[i]} alt={`${p.name} ${i + 1}`} width="70" />}
        </label>
      ))}
      <button>Save pictures</button>
    </form>
  );
}

export default function AdminPanels() {
  const [data, setData] = useState(null);
  const [message, setMessage] = useState('');
  const [stock, setStock] = useState(null);
  const load = useCallback(() => {
    getCatalogue().then(d => setStock(d.stock)).catch(() => setStock(null));
    return api('/admin/overview').then(setData).catch(e => setMessage(e.message));
  }, []);
  useEffect(() => { load(); }, [load]);
  // Stock changes when orders are paid or other people add batches, so it is checked again.
  useEffect(() => {
    const refresh = () => getCatalogue().then(d => setStock(d.stock)).catch(() => { /* keep the last figures */ });
    const timer = setInterval(refresh, 30000);
    addEventListener('focus', refresh);
    return () => { clearInterval(timer); removeEventListener('focus', refresh); };
  }, []);
  const run = async action => {
    setMessage('');
    try { await action(); setMessage('Saved'); await load(); } catch (e) { setMessage(e.message); }
  };
  if (!data) return <p role="status">{message || 'Loading figures.'}</p>;

  // Empty defaults, so a list the server does not send cannot blank the page.
  const { stats: s = {}, payments = [], products = [], outlets = [], orders = [], farmers = [] } = data;
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Nairobi' });
  const payOut = p => {
    const reference = prompt(`You owe ${p.name} ${money(p.due)}. Send it first, then enter the M-Pesa or bank reference.`);
    if (reference) run(() => api('/admin/payouts', { outletId: p.outletId, reference }));
  };
  return (
    <>
      {message && <p role="status">{message}</p>}
      <div className="admin-stats">
        {[[s.orders, 'Orders'], [money(s.sales), 'Website sales'], [money(s.outletShare), 'Outlet share (wholesale)'], [money(s.margin), 'Platform margin'],
          [s.collected, 'Collected'], [s.customers, 'Customers'], [s.items, 'Items sold']].map(([n, label]) => <div className="card" key={label}><h3>{n}</h3>{label}</div>)}
      </div>

      <PaymentSwitch />

      <h2>Outlet payments</h2>
      <Table heads={['Outlet', 'Awaiting collection', 'Due now', 'Paid', '']}>
        {payments.map(p => <tr key={p.outletId}><td>{p.name}</td><td>{money(p.awaiting)}</td><td>{money(p.due)}</td><td>{money(p.paid)}</td>
          <td>{p.due > 0 && <button type="button" onClick={() => payOut(p)}>Mark as paid</button>}</td></tr>)}
      </Table>

      <h2>Prices (KSh)</h2>
      <Table heads={['Vegetable', 'Wholesale', 'Website', 'Margin', 'On sale', '']}>
        {products.map(p => <PriceRow key={p._id} p={p} run={run} />)}
      </Table>

      <h2>Stock and bunch size</h2>
      <Table heads={['Vegetable', 'In stock', 'One bunch feeds (people)', '']}>
        {products.map(v => <ServesRow key={v._id} p={v} run={run}
          split={stock && outlets.filter(o => o.active !== false)
            .map(o => [o.name, stock.find(x => x.productId === v._id && x.outletId === o._id)?.qty ?? 0])
            .filter(([, qty]) => qty > 0)} />)}
      </Table>

      <h2>Photos (up to 3 each)</h2>
      <div className="card">{products.map(p => <PhotoRow key={p._id} p={p} run={run} />)}</div>

      <h2>Add stock for a farmer</h2>
      <form className="card admin-grid" onSubmit={e => { const v = values(e); run(() => api('/admin/stock', v)); }}>
        <label>Farmer<select name="farmerId"><option value="">Not registered</option>{farmers.map(x => <option key={x._id} value={x._id}>{x.name}</option>)}</select></label>
        <label>Farm<input name="farmName" required /></label>
        <Pick label="Vegetable" name="productId" options={products.map(p => [p._id, p.name])} />
        <label>Number of batches<input name="batches" type="number" min="1" max="20" defaultValue="1" required /></label>
        <label>Bunches per batch<input name="quantity" type="number" min="1" defaultValue="20" required /></label>
        <label>Harvest date<input name="harvested" type="date" max={today} defaultValue={today} required /></label>
        <Pick label="Send to" name="outletId" options={outlets.map(o => [o._id, o.name])} />
        <Pick label="Manure" name="manure" options={[['Composted manure'], ['Other'], ['None']]} />
        <Pick label="Washing" name="washed" options={[['Rinsed in treated water'], ['Not washed']]} />
        <Pick label="Transport" name="transport" options={[['Covered crates, van'], ['Covered crates, motorbike'], ['Cool box, matatu parcel']]} />
        <button>Add stock</button>
      </form>

      <h2>All orders</h2>
      <Table heads={['Order', 'Customer', 'Outlet', 'Pickup', 'Total', 'Status']}>
        {orders.map(o => <tr key={o.id}><td>{o.id.slice(-6)}</td><td>{o.customer}</td><td>{o.outlet}</td>
          <td>{o.pickupAt ? new Date(o.pickupAt).toLocaleString('en-KE') : ''}</td><td>{money(o.total)}</td><td>{o.status}</td></tr>)}
        {!orders.length && <tr><td colSpan="6">No orders yet.</td></tr>}
      </Table>

      <h2>Pickup point pictures</h2>
      <div className="card">
        {outlets.map(o => (
          <form className="admin-grid" key={`${o._id}-${o.photo ?? ''}`} onSubmit={e => { const v = values(e); run(() => api(`/admin/outlets/${o._id}/photo`, v, 'PUT')); }}>
            <label>{o.name}<input name="photo" type="url" placeholder="https://i.ibb.co/…" defaultValue={o.photo ?? ''} /></label>
            {outletPhoto(o) && <img src={outletPhoto(o)} alt={o.name} width="90" />}
            <button>Save picture</button>
            {o.photo && <button type="button" onClick={() => run(() => api(`/admin/outlets/${o._id}/photo`, { photo: '' }, 'PUT'))}>Use original</button>}
          </form>
        ))}
      </div>

      <h2>Pickup point areas</h2>
      <div className="card admin-grid">
        {outlets.map(o => <label key={o._id}>{o.name}<input defaultValue={o.area}
          onBlur={e => { const area = e.target.value.trim(); if (area !== o.area) run(() => api(`/admin/outlets/${o._id}/area`, { area }, 'PUT')); }} /></label>)}
      </div>
    </>
  );
}
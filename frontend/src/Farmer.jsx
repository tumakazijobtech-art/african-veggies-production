import { useCallback, useEffect, useState } from 'react';
import { api, getCatalogue } from './api.js';

export default function Farmer({ user }) {
  const [data, setData] = useState(null);
  const [message, setMessage] = useState('');
  const load = useCallback(() => Promise.all([getCatalogue(), api('/farm/harvests')])
    .then(([c, h]) => setData({ ...c, harvests: h.harvests })).catch(e => setMessage(e.message)), []);
  useEffect(() => { load(); }, [load]);
  const submit = async e => {
    e.preventDefault();
    const form = e.currentTarget;
    try { await api('/farm/harvests', Object.fromEntries(new FormData(form))); setMessage('Sent for approval'); form.reset(); await load(); }
    catch (err) { setMessage(err.message); }
  };
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Nairobi' });
  const select = (label, name, options) => (
    <label>{label}<select name={name} required>{options.map(([v, t = v]) => <option key={v} value={v}>{t}</option>)}</select></label>
  );
  return (
    <main className="wrap" id="view">
      <h1>Farmer dashboard</h1>
      <p>Signed in as {user.name}.</p>
      {message && <p role="status">{message}</p>}
      {data && (
        <>
          <h2>Record a harvest</h2>
          <form className="card admin-grid" onSubmit={submit}>
            <label>Farm<input name="farmName" required /></label>
            {select('Vegetable', 'productId', data.products.map(p => [p._id, p.name]))}
            <label>Bunches<input name="quantity" type="number" min="1" max="1000" required /></label>
            <label>Harvest date<input name="harvested" type="date" max={today} defaultValue={today} required /></label>
            {select('Send to', 'outletId', data.outlets.map(o => [o._id, o.name]))}
            {select('Manure', 'manure', [['Composted manure'], ['Other'], ['None']])}
            {select('Washing', 'washed', [['Rinsed in treated water'], ['Not washed']])}
            {select('Transport', 'transport', [['Covered crates, van'], ['Covered crates, motorbike'], ['Cool box, matatu parcel']])}
            <button>Send for approval</button>
          </form>
          <h2>My harvests</h2>
          {data.harvests.map(h => (
            <p className="card" key={h._id}>{h.harvested}: {h.quantity} {data.products.find(p => p._id === h.productId)?.name ?? h.productId}. <strong>{{ pending: 'Waiting for approval', approved: 'Added to stock', rejected: 'Rejected' }[h.status]}</strong></p>
          ))}
          {!data.harvests.length && <p>No harvests recorded yet.</p>}
        </>
      )}
    </main>
  );
}
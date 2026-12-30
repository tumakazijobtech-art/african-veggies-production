import { useCallback, useEffect, useState } from 'react';
import { api, getCatalogue } from './api.js';

export default function AdminExtras() {
  const [data, setData] = useState(null);
  const [message, setMessage] = useState('');
  const load = useCallback(() => Promise.all([getCatalogue(), api('/admin/harvests')])
    .then(([c, h]) => setData({ ...c, harvests: h.harvests })).catch(e => setMessage(e.message)), []);
  useEffect(() => { load(); }, [load]);
  const run = async action => {
    setMessage('');
    try { await action(); setMessage('Saved'); await load(); return true; } catch (e) { setMessage(e.message); return false; }
  };
  const send = (path, method) => async e => {
    e.preventDefault();
    const form = e.currentTarget;
    if (await run(() => api(path, Object.fromEntries(new FormData(form)), method)) && !method) form.reset();
  };
  if (!data) return <p role="status">{message || 'Loading.'}</p>;
  const name = (list, id) => list.find(x => x._id === id)?.name ?? id;
  return (
    <>
      {message && <p role="status">{message}</p>}
      <h2>Stock awaiting approval</h2>
      <button type="button" onClick={load}>Refresh</button>
      {data.harvests.map(h => (
        <div className="card" key={h._id}>
          <p><strong>{h.farmer}, {h.farmName}:</strong> {h.quantity} {name(data.products, h.productId)} to {name(data.outlets, h.outletId)}, harvested {h.harvested}</p>
          <p>{h.manure}. {h.washed}. {h.transport}.</p>
          <button type="button" onClick={() => run(() => api(`/admin/harvests/${h._id}`, { approve: true }, 'PUT'))}>Approve</button>{' '}
          <button type="button" onClick={() => run(() => api(`/admin/harvests/${h._id}`, { approve: false }, 'PUT'))}>Reject</button>
        </div>
      ))}
      {!data.harvests.length && <p>Nothing to approve.</p>}

      <h2>Add a farmer</h2>
      <form className="card admin-grid" onSubmit={send('/admin/farmers')}>
        <label>Name<input name="name" required /></label>
        <label>Phone<input name="phone" type="tel" required /></label>
        <button>Save farmer</button>
      </form>

      <h2>Cooking videos</h2>
      <div className="card">
        {data.products.map(p => (
          <form className="admin-grid" key={p._id} onSubmit={send(`/admin/products/${p._id}/video`, 'PUT')}>
            <label>{p.name}<input name="link" type="url" placeholder="https://youtu.be/…" defaultValue={p.video ? `https://youtu.be/${p.video}` : ''} /></label>
            <button>Save video</button>
          </form>
        ))}
      </div>
    </>
  );
}
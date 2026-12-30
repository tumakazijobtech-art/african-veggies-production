import { useEffect, useState } from 'react';
import { api } from './api.js';
import { batchCode } from './batchCode.js';

export default function MyOrders() {
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { api('/orders/mine').then(d => setOrders(d.orders)).catch(e => setError(e.message)); }, []);
  return (
    <main className="wrap" id="view">
      <h1>My orders</h1>
      {error && <p role="alert">{error}</p>}
      {!orders && !error && <p role="status">Loading your orders.</p>}
      {orders?.length === 0 && <p>You have no paid orders yet.</p>}
      {orders?.map(o => (
        <div className="card" key={o._id}>
          <p>{o.items.map(i => `${i.qty} ${i.name}`).join(', ')} (KSh {o.total})</p>
          <p>Status: {o.status}</p>
          {o.batchIds?.map(id => <p key={id}><a href={`#trace/${batchCode(id)}`}>Trace batch {batchCode(id)}</a></p>)}
          {['paid', 'ready'].includes(o.status) && <p>Pickup code: <strong>{o.pickupCode}</strong></p>}
        </div>
      ))}
    </main>
  );
}
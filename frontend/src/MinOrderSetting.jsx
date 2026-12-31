import { useEffect, useState } from 'react';
import { api } from './api.js';

export default function MinOrderSetting() {
  const [amount, setAmount] = useState(''); // '' while loading
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    api('/min-order').then(d => setAmount(String(d.amount))).catch(e => setMessage(e.message));
  }, []);
  const save = async e => {
    e.preventDefault();
    setBusy(true); setMessage('');
    try {
      const d = await api('/admin/min-order', { amount: Number(amount) }, 'PUT');
      setMessage(d.amount ? `Saved. The minimum order is now KSh ${d.amount}.` : 'Saved. There is no minimum order.');
    } catch (err) { setMessage(err.message); }
    setBusy(false);
  };
  return (
    <form className="card" onSubmit={save}>
      <h2>Minimum order</h2>
      <label>Minimum order (KSh)
        <input type="number" min="0" max="10000" step="1" required value={amount} onChange={e => setAmount(e.target.value)} />
      </label>
      <p>Enter 0 for no minimum.</p>
      <button disabled={busy || amount === ''}>{busy ? 'Saving' : 'Save'}</button>
      {message && <p role="status">{message}</p>}
    </form>
  );
}
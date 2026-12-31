import { useState } from 'react';
import './Receipt.css';

const KEY = 'av-receipt';
const token = () => { try { return (localStorage.getItem('av-token') ?? '').slice(-16); } catch { return ''; } };
const money = n => `KSh ${n.toLocaleString('en-KE')}`;
const when = value => new Date(value).toLocaleString('en-GB', { timeZone: 'Africa/Nairobi', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

// Kept for this tab, so a refresh does not lose it. Only shown to the person who paid.
export const loadReceipt = () => {
  try { const r = JSON.parse(sessionStorage.getItem(KEY)); return r && r.owner === token() ? r : null; } catch { return null; }
};
export const saveReceipt = receipt => {
  try {
    if (receipt) sessionStorage.setItem(KEY, JSON.stringify({ ...receipt, owner: token() }));
    else sessionStorage.removeItem(KEY);
  } catch { /* storage blocked */ }
};

export default function Receipt({ receipt: r, onDone, onOrders }) {
  const [copied, setCopied] = useState(false);
  const copy = () => navigator.clipboard?.writeText(r.code).then(() => setCopied(true)).catch(() => {});
  return (
    <div className="receipt-page">
      <div className="paper" role="status">
        <img className="logo" src="/images/african-veggies-logo.svg" alt="African Veggies" />
        <h1>Order confirmed</h1>
        <p className="small">{when(r.paidAt)}{r.number && <> · No. {r.number}</>}</p>

        <table>
          <thead><tr><th>Item</th><th>Qty</th><th>Amount</th></tr></thead>
          <tbody>
            {r.items.map(i => (
              <tr key={i.name}><td>{i.name}<small>@ {money(i.price)}</small></td><td>{i.qty}</td><td>{money(i.price * i.qty)}</td></tr>
            ))}
          </tbody>
          <tfoot><tr><td colSpan="2">TOTAL PAID</td><td>{money(r.total)}</td></tr></tfoot>
        </table>

        <dl>
          <dt>Collect from</dt><dd>{r.outlet}{r.location && <small>{r.location}</small>}</dd>
          <dt>Pickup time</dt><dd>{r.pickupAt ? when(r.pickupAt) : 'Any opening hour'}</dd>
          {r.phone && <><dt>Support</dt><dd><a href={`tel:${r.phone}`}>{r.phone}</a></dd></>}
        </dl>

        <p className="label">YOUR PICKUP CODE</p>
        <p className="code">{r.code}</p>
        <p className="small">Show this code when you collect.</p>
        <p className="note">Wash vegetables in safe water and cook them thoroughly.</p>
        <p className="thanks">*** Thank you ***</p>
      </div>

      <div className="receipt-actions">
        <button type="button" onClick={copy}>{copied ? 'Copied' : 'Copy code'}</button>
        <button type="button" className="alt" onClick={() => print()}>Print or save</button>
        <button type="button" className="alt" onClick={onOrders}>View my orders</button>
        <button type="button" className="alt" onClick={onDone}>Done</button>
      </div>
    </div>
  );
}
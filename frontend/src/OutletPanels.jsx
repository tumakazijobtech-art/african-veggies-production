import { useEffect, useState } from 'react';
import { api } from './api.js';
import { batchCode } from './batchCode.js';

const money = n => `KSh ${n.toLocaleString('en-KE')}`;
const day = d => d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '';
const Table = ({ heads, rows, empty }) => (
  <div className="card table"><table>
    <thead><tr>{heads.map(h => <th key={h}>{h}</th>)}</tr></thead>
    <tbody>
      {rows.map(([key, ...cells]) => <tr key={key}>{cells.map((c, i) => <td key={i}>{c}</td>)}</tr>)}
      {!rows.length && <tr><td colSpan={heads.length}>{empty}</td></tr>}
    </tbody>
  </table></div>
);

// "refresh" changes whenever the dashboard reloads, so these figures stay current.
export default function OutletPanels({ refresh }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { api('/outlet/summary').then(d => { setData(d); setError(''); }).catch(e => setError(e.message)); }, [refresh]);
  if (error) return <p role="alert">{error}</p>;
  if (!data) return <p role="status">Loading your figures.</p>;
  if (!data.outlet) return <p role="alert">Your account has no outlet. Ask the admin to add you again.</p>;
  const { outlet, earnings, stock, collected, payouts } = data;
  return (
    <>
      <p><strong>{outlet.name}</strong>, {outlet.area}</p>
      <div className="admin-stats">
        {[[earnings.awaiting, 'Awaiting collection'], [earnings.due, 'Due to you'], [earnings.paid, 'Paid to you']].map(([n, label]) =>
          <div className="card" key={label}><h3>{money(n)}</h3>{label}</div>)}
      </div>
      <h2>Stock on hand</h2>
      <Table heads={['Code', 'Vegetable', 'Farm', 'Harvested', 'Left']} empty="No fresh stock."
        rows={stock.map(s => [s.id, batchCode(s.id), s.name, s.farm, day(s.harvested), `${s.left} of ${s.quantity}`])} />
      <h2>Collected orders</h2>
      <Table heads={['Date', 'Items', 'Your share', 'Payment']} empty="Nothing collected yet."
        rows={collected.map(o => [o.id, day(o.date), o.items, money(o.share), o.paidOut ? 'Paid' : 'Due'])} />
      <h2>Payments to you</h2>
      <Table heads={['Date', 'Amount', 'Reference']} empty="No payments yet."
        rows={payouts.map(p => [p.id, day(p.date), money(p.amount), p.reference])} />
    </>
  );
}
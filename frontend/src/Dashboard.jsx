import { useCallback, useEffect, useState } from 'react';
import { api, getCatalogue } from './api.js';
import AdminPanels from './AdminPanels.jsx';
import './AdminPanels.css';
import AdminExtras from './AdminExtras.jsx';
import Farmer from './Farmer.jsx';
import Innovator from './Innovator.jsx';
import AdminIdeas from './AdminIdeas.jsx';
import AdminLocations from './AdminLocations.jsx';
import OutletPanels from './OutletPanels.jsx';
import './AdminDashboard.css';

const SOON = { };

function Form({ title, fields, button, onSubmit }) {
  return (
    <form className="card" onSubmit={async e => { e.preventDefault(); const form = e.currentTarget; if (await onSubmit(Object.fromEntries(new FormData(form)))) form.reset(); }}>
      <h2>{title}</h2>
      {fields.map(([name, label, options, type = 'text']) => (
        <label key={name}>{label}
          {options
            ? <select name={name} required>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
            : <input name={name} type={type} required />}
        </label>
      ))}
      <button>{button}</button>
    </form>
  );
}

function Order({ order, run }) {
  const [code, setCode] = useState('');
  return (
    <div className="card">
      <strong>{order.customer}</strong> <a href={`tel:${order.phone}`}>{order.phone}</a>
      <p>{order.items.map(i => `${i.qty} ${i.name}`).join(', ')} (KSh {order.total})</p>
      {order.pickupAt && <p>Pickup {new Date(order.pickupAt).toLocaleString('en-KE')}</p>}
      {order.note && <p>Note: {order.note}</p>}
      {order.shortStock && <p role="alert">Stock is short. Call the customer.</p>}
      {order.status === 'paid'
        ? <button type="button" onClick={() => run(() => api(`/manage/orders/${order._id}/ready`, {}, 'PUT'))}>Mark ready</button>
        : <><label>Pickup code<input inputMode="numeric" maxLength="6" value={code} onChange={e => setCode(e.target.value)} /></label>
          <button type="button" disabled={code.length !== 6} onClick={() => run(() => api(`/manage/orders/${order._id}/collect`, { code }, 'PUT'))}>Confirm collection</button></>}
    </div>
  );
}

export default function Dashboard({ user }) {
  const admin = user.role === 'admin';
  const [data, setData] = useState({ orders: [], outlets: [], products: [], areas: [] });
  const [message, setMessage] = useState('');
  const [search, setSearch] = useState('');
  const load = useCallback(async () => {
    try {
      const [o, c, a] = await Promise.all([api('/manage/orders'), getCatalogue(), admin ? api('/manage/outlets') : null]);
      const places = admin ? await api('/locations') : null;
      const areas = [...new Set(places?.institutions.flatMap(i => i.areas) ?? [])].sort();
      setData({ orders: o.orders, products: c.products, outlets: a?.outlets ?? [], areas });
    } catch (e) { setMessage(e.message); }
  }, [admin]);
  useEffect(() => { if (!SOON[user.role] && user.role !== 'farmer' && user.role !== 'innovator') load(); }, [load, user.role]);

  const run = async action => {
    setMessage('');
    try { await action(); setMessage('Saved'); await load(); return true; }
    catch (e) { setMessage(e.message); return false; }
  };

  if (user.role === 'farmer') return <Farmer user={user} />;
  if (user.role === 'innovator') return <Innovator user={user} />;
  if (SOON[user.role]) return <main className="wrap" id="view"><h1>{SOON[user.role][0]}</h1><p>Coming next: {SOON[user.role][1]}</p></main>;

  const outlets = data.outlets.map(o => [o._id, o.name]);
  const find = search.trim().toLowerCase();
  const shown = data.orders.filter(o => `${o.customer} ${o.phone}`.toLowerCase().includes(find));
  const group = (title, status, empty) => {
    const list = shown.filter(o => o.status === status);
    return <>
      <h2>{title} ({list.length})</h2>
      {list.length ? <div className="dash-orders">{list.map(o => <Order key={o._id} order={o} run={run} />)}</div> : <p className="muted">{empty}</p>}
    </>;
  };
  const orders = <>
    <div className="dash-tools">
      <label>Find a customer<input type="search" placeholder="Name or phone" value={search} onChange={e => setSearch(e.target.value)} /></label>
      <button type="button" onClick={load}>Refresh</button>
    </div>
    {group('Ready for collection', 'ready', 'Nothing waiting for collection.')}
    {group('To pack', 'paid', 'No paid orders to pack.')}
  </>;

  return (
    <main className="wrap dash" id="view">
      <h1>{admin ? 'Admin dashboard' : 'Outlet dashboard'}</h1>
      {message && <p className="dash-msg" role="status">{message}</p>}
      {admin ? (
        <AdminPanels refresh={data} orders={orders}
          areas={data.areas} outletForms={<>
            <AdminLocations onChange={load} />
            <Form title="Add an outlet" button="Add outlet" onSubmit={v => run(() => api('/manage/outlets', v))}
              fields={[['name', 'Name'], ['area', 'Area', data.areas.map(a => [a, a])], ['location', 'Location'], ['phone', 'Phone', null, 'tel'], ['opens', 'Opens (hour 0 to 23)', null, 'number'], ['closes', 'Closes (hour 1 to 24)', null, 'number']]} />
            <Form title="Add outlet staff" button="Save staff" onSubmit={v => run(() => api('/manage/staff', v))}
              fields={[['name', 'Name'], ['phone', 'Phone', null, 'tel'], ['outletId', 'Outlet', outlets]]} />
            <section className="card">
              <h2>Outlets</h2>
              {data.outlets.map(o => (
                <p key={o._id}>{o.name}, {o.area}{' '}
                  <button type="button" onClick={() => run(() => api(`/manage/outlets/${o._id}`, { active: !o.active }, 'PUT'))}>{o.active ? 'Suspend' : 'Resume'}</button>{' '}
                  <button type="button" onClick={() => confirm(`Remove ${o.name}? This cannot be undone.`) && run(() => api(`/admin/outlets/${o._id}`, undefined, 'DELETE'))}>Remove</button>
                  {!o.active && <em> Suspended</em>}
                </p>
              ))}
            </section>
          </>}
          more={<><AdminExtras /><AdminIdeas /></>} />
      ) : <>
        {orders}
        <OutletPanels refresh={data} />
      </>}
    </main>
  );
}
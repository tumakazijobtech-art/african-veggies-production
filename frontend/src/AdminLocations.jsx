import { useEffect, useState } from 'react';
import { api } from './api.js';

function AddForm({ label, button, busy, onAdd }) {
  const [value, setValue] = useState('');
  async function submit(e) {
    e.preventDefault();
    if (await onAdd(value)) setValue('');
  }
  return (
    <form onSubmit={submit}>
      <label>{label}<input required maxLength="60" value={value} onChange={e => setValue(e.target.value)} /></label>
      <button disabled={busy}>{button}</button>
    </form>
  );
}

export default function AdminLocations({ onChange }) {
  const [list, setList] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function call(path, body, method) {
    setBusy(true); setError('');
    let ok = false;
    try { setList((await api(path, body, method)).institutions); ok = true; if (path !== '/locations') onChange?.(); }
    catch (err) { setError(err.message); }
    setBusy(false);
    return ok;
  }
  useEffect(() => { call('/locations'); }, []);

  return (
    <section className="card">
      <h2>Institutions and areas</h2>
      {error && <p role="alert">{error}</p>}
      <AddForm label="New institution" button="Add institution" busy={busy} onAdd={name => call('/admin/institutions', { name })} />
      {!list && !error && <p>Loading...</p>}
      {list?.length === 0 && <p>No institutions yet. Add the first one, then its areas.</p>}
      {list?.map(i => (
        <div key={i._id}>
          <h3>{i.name}</h3>
          <ul>
            {i.areas.map(area => (
              <li key={area}>
                {area}{' '}
                <button type="button" disabled={busy} aria-label={`Remove ${area}`} onClick={() => confirm(`Remove ${area}?`) && call(`/admin/institutions/${i._id}/areas`, { area }, 'DELETE')}>Remove</button>
              </li>
            ))}
          </ul>
          <AddForm label={`New area near ${i.name}`} button="Add area" busy={busy} onAdd={area => call(`/admin/institutions/${i._id}/areas`, { area })} />
          <button type="button" disabled={busy} onClick={() => confirm(`Remove ${i.name} and its areas?`) && call(`/admin/institutions/${i._id}`, undefined, 'DELETE')}>Remove institution</button>
        </div>
      ))}
    </section>
  );
}
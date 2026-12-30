import { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';
import { STAGES } from './stages.js';

const Stage = ({ value }) => (
  <label>Stage<select name="stage" defaultValue={value ?? 1}>{Object.entries(STAGES).map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
);

export default function Innovator({ user }) {
  const [list, setList] = useState([]);
  const [message, setMessage] = useState('');
  const load = useCallback(() => api('/innovator/ideas').then(d => setList(d.ideas)).catch(e => setMessage(e.message)), []);
  useEffect(() => { load(); }, [load]);
  const send = (path, method, done) => async e => {
    e.preventDefault();
    const form = e.currentTarget;
    try { await api(path, Object.fromEntries(new FormData(form)), method); setMessage(done); if (!method) form.reset(); await load(); }
    catch (err) { setMessage(err.message); }
  };
  return (
    <main className="wrap" id="view">
      <h1>Innovator dashboard</h1>
      <p>Signed in as {user.name}.</p>
      {message && <p role="status">{message}</p>}
      <h2>Add a product idea</h2>
      <form className="card admin-grid" onSubmit={send('/innovator/ideas', undefined, 'Sent for approval')}>
        <label>Name<input name="name" maxLength="80" required /></label>
        <label>Vegetable<input name="vegetable" maxLength="80" required /></label>
        <label>What it is<input name="description" maxLength="300" required /></label>
        <label>What to prove first<input name="prove" maxLength="300" required /></label>
        <Stage />
        <button>Send for approval</button>
      </form>
      <h2>My ideas</h2>
      {list.map(i => (
        <form className="card admin-grid" key={i._id} onSubmit={send(`/innovator/ideas/${i._id}`, 'PUT', 'Saved')}>
          <p><strong>{i.name}</strong><br />{i.approved ? 'Public' : 'Not public'}. {i.people} interested.</p>
          <Stage value={i.stage} />
          <label>Test notes (private)<textarea name="testNotes" maxLength="1000" defaultValue={i.testNotes ?? ''} /></label>
          <button>Save</button>
        </form>
      ))}
      {!list.length && <p>No ideas yet.</p>}
    </main>
  );
}
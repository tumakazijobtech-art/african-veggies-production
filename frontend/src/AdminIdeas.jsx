import { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';
import { STAGES } from './stages.js';

export default function AdminIdeas() {
  const [list, setList] = useState([]);
  const [message, setMessage] = useState('');
  const load = useCallback(() => api('/admin/ideas').then(d => setList(d.ideas)).catch(e => setMessage(e.message)), []);
  useEffect(() => { load(); }, [load]);
  const run = async action => {
    try { await action(); setMessage('Saved'); await load(); return true; } catch (e) { setMessage(e.message); return false; }
  };
  const add = async e => {
    e.preventDefault();
    const form = e.currentTarget;
    if (await run(() => api('/admin/innovators', Object.fromEntries(new FormData(form))))) form.reset();
  };
  return (
    <>
      <h2>Add an innovator</h2>
      <form className="card admin-grid" onSubmit={add}>
        <label>Name<input name="name" required /></label>
        <label>Phone<input name="phone" type="tel" required /></label>
        <button>Save innovator</button>
      </form>
      <h2>Product ideas</h2>
      {message && <p role="status">{message}</p>}
      {list.map(i => (
        <div className="card" key={i._id}>
          <p><strong>{i.name}</strong> ({STAGES[i.stage]}, {i.people} interested)</p>
          <p>{i.description} To prove: {i.prove}</p>
          {i.testNotes && <p>Test notes: {i.testNotes}</p>}
          <button type="button" onClick={() => run(() => api(`/admin/ideas/${i._id}`, { approved: !i.approved }, 'PUT'))}>{i.approved ? 'Hide' : 'Approve and publish'}</button>
        </div>
      ))}
      {!list.length && <p>No ideas submitted yet.</p>}
    </>
  );
}
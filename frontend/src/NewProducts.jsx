import { useEffect, useState } from 'react';
import { api } from './api.js';
import { STAGES } from './stages.js';

export default function NewProducts({ user }) {
  const [list, setList] = useState(null);
  const [mine, setMine] = useState([]);
  const [error, setError] = useState('');
  useEffect(() => { api('/ideas').then(d => setList(d.ideas)).catch(e => setError(e.message)); }, []);
  useEffect(() => {
    if (user) api('/ideas/interest').then(d => setMine(d.ids)).catch(e => setError(e.message));
    else setMine([]);
  }, [user]);
  const toggle = async id => {
    if (!user) { location.hash = 'login'; return; }
    const want = !mine.includes(id);
    try { await api(`/ideas/${id}/interest`, { want }, 'PUT'); setMine(m => want ? [...m, id] : m.filter(x => x !== id)); setError(''); }
    catch (e) { setError(e.message); }
  };
  return (
    <main className="wrap" id="view">
      <h1>New products</h1>
      <p><strong>These are ideas, not yet on sale.</strong> Each needs testing and certification first. Tell us which you want.</p>
      {error && <p role="alert">{error}</p>}
      {!list && !error && <p role="status">Loading ideas.</p>}
      {list?.length === 0 && <p>No ideas yet. Please check back soon.</p>}
      <div className="admin-stats">
        {list?.map(i => (
          <article className="card" key={i._id}>
            <small>{STAGES[i.stage]}</small>
            <h3>{i.name}</h3>
            <p>{i.description}</p>
            <p><strong>{i.vegetable}.</strong> To prove: {i.prove}</p>
            <button type="button" aria-pressed={mine.includes(i._id)} onClick={() => toggle(i._id)}>{mine.includes(i._id) ? '✓ You would buy this' : 'I would buy this'}</button>
          </article>
        ))}
      </div>
    </main>
  );
}
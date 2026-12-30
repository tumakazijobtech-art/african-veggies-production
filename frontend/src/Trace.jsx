import { useEffect, useState } from 'react';
import { api } from './api.js';

export default function Trace({ code = '' }) {
  const [text, setText] = useState(code);
  const [batch, setBatch] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    setText(code); setBatch(null); setError('');
    if (!code) return;
    let current = true; // ignore a slow answer for an earlier code
    api(`/trace/${encodeURIComponent(code)}`).then(b => current && setBatch(b)).catch(e => current && setError(e.message));
    return () => { current = false; };
  }, [code]);
  const submit = e => { e.preventDefault(); location.hash = `trace/${text.trim()}`; };
  return (
    <main className="wrap" id="view">
      <h1>Trace a batch</h1>
      <form className="card narrow" onSubmit={submit}>
        <label>Batch code<input value={text} onChange={e => setText(e.target.value)} placeholder="AV-1A2B3C4D" required /></label>
        <button>Trace</button>
      </form>
      {error && <p role="alert">{error}</p>}
      {code && !batch && !error && <p role="status">Looking up the batch.</p>}
      {batch && (
        <div className="card">
          <h2>{batch.vegetable} ({batch.code})</h2>
          <dl>
            {[['Farm', batch.farm], ['Harvested', batch.harvested], ['Manure', batch.manure], ['Washing', batch.washed], ['Transport', batch.transport], ['Outlet', batch.outlet]]
              .map(([label, value]) => <div key={label}><dt><strong>{label}</strong></dt><dd>{value || 'Not recorded'}</dd></div>)}
          </dl>
          <p>These details are as reported. They are not a test result or a certification.</p>
        </div>
      )}
    </main>
  );
}
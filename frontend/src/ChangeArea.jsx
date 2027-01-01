import { useState } from 'react';
import { api } from './api.js';
import { NO_INSTITUTION, areasFor } from './locations.js';

// Lets a signed-in customer update where they live after moving.
export default function ChangeArea({ user, onSaved }) {
  const [form, setForm] = useState(null); // null = closed
  const [institutions, setInstitutions] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const open = async () => {
    setError('');
    setForm({ institution: user.institution || (user.area ? NO_INSTITUTION : ''), area: user.area || '' });
    try { setInstitutions((await api('/locations')).institutions); } catch (err) { setError(err.message); }
  };
  const save = async e => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      const data = await api('/auth/me/area', { area: form.area, institution: form.institution === NO_INSTITUTION ? '' : form.institution }, 'PUT');
      setForm(null);
      onSaved(data.user);
    } catch (err) { setError(err.message); }
    setBusy(false);
  };

  if (!form) return (
    <p>{user.area ? <>You live in <strong>{user.area}</strong>. </> : 'Tell us where you live to see nearby pickup points first. '}
      <button type="button" onClick={open}>{user.area ? 'Moved? Change' : 'Add my area'}</button></p>
  );
  const areas = areasFor(institutions, form.institution);
  return (
    <form className="card narrow" onSubmit={save}>
      <label>Institution or university
        <select required value={form.institution} onChange={e => setForm({ institution: e.target.value, area: '' })}>
          <option value="">Select your institution</option>
          {institutions.map(i => <option key={i._id}>{i.name}</option>)}
          <option>{NO_INSTITUTION}</option>
        </select>
      </label>
      <label>Area of residence
        <select required={areas.length > 0} disabled={!form.institution} value={form.area} onChange={e => setForm({ ...form, area: e.target.value })}>
          <option value="">{form.institution ? 'Select your area' : 'Select an institution first'}</option>
          {areas.map(a => <option key={a}>{a}</option>)}
        </select>
      </label>
      {error && <p role="alert">{error}</p>}
      <div className="actions">
        <button type="button" disabled={busy} onClick={() => setForm(null)}>Cancel</button>
        <button disabled={busy}>{busy ? 'Saving' : 'Save'}</button>
      </div>
    </form>
  );
}
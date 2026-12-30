import { useState } from 'react';
import { api } from './api.js';

export default function Login({ onDone }) {
  const [form, setForm] = useState({ phone: '', name: '', code: '' });
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const field = key => ({ value: form[key], onChange: e => setForm({ ...form, [key]: e.target.value }) });

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      if (!sent) { await api('/auth/request-code', { phone: form.phone }); setSent(true); }
      else {
        const { token, user } = await api('/auth/verify-code', form);
        localStorage.setItem('av-token', token);
        onDone(user);
      }
    } catch (err) { setError(err.message); }
    setBusy(false);
  }

  return (
    <main className="wrap" id="view"><div className="card narrow auth">
      <h1>Log in or sign up</h1>
      <form onSubmit={submit}>
        <label>Phone number<input type="tel" autoComplete="tel" placeholder="0712 345 678" required disabled={sent} {...field('phone')} /></label>
        {sent && (
          <>
            <label>6-digit code from the SMS<input inputMode="numeric" autoComplete="one-time-code" maxLength="6" required {...field('code')} /></label>
            <label>Your name (first time only)<input autoComplete="name" maxLength="40" {...field('name')} /></label>
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <button disabled={busy}>{sent ? 'Verify code' : 'Send me a code'}</button>
        {sent && <button type="button" onClick={() => { setSent(false); setError(''); }}>Change number or resend</button>}
      </form>
    </div></main>
  );
}

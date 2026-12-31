import { useState } from 'react';
import { api } from './api.js';
import StepBar from './StepBar.jsx';
import { savedOrder } from './order.js';

export default function Login({ mode, onDone }) {
  const login = mode === 'login', signup = mode === 'signup';
  const [form, setForm] = useState({ phone: '', name: '', code: '', password: '' });
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [show, setShow] = useState(false);
  const field = key => ({ value: form[key], onChange: e => setForm({ ...form, [key]: e.target.value }) });

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      if (!login && !sent) { await api('/auth/request-code', { phone: form.phone, mode }); setSent(true); }
      else {
        const { token, user } = await api(login ? '/auth/login' : '/auth/verify-code', form);
        localStorage.setItem('av-token', token);
        onDone(user);
      }
    } catch (err) { setError(err.message); }
    setBusy(false);
  }

  // Back to the vegetables. The cart is kept.
  const back = () => {
    try { sessionStorage.setItem('av-order', JSON.stringify({ ...savedOrder(), step: 1 })); } catch { /* storage blocked */ }
    location.hash = 'order';
  };

  return (
    <main className="wrap" id="view"><div className="card narrow auth">
      <h1>{login ? 'Log in' : signup ? 'Sign up' : 'Forgot password'}</h1>
      <form onSubmit={submit}>
        {signup && <label>Your name<input autoComplete="name" maxLength="40" required disabled={sent} {...field('name')} /></label>}
        <label>Phone number<input type="tel" autoComplete="tel" placeholder="0712 345 678" required disabled={sent} {...field('phone')} /></label>
        {(login || sent) && (
          <>
            <label htmlFor="password">{login ? 'Password' : 'New password (at least 6 characters)'}</label>
            <input id="password" type={show ? 'text' : 'password'} autoCapitalize="none" spellCheck={false} autoComplete={login ? 'current-password' : 'new-password'} minLength={login ? undefined : 6} maxLength="128" required {...field('password')} />
            <button type="button" aria-pressed={show} aria-controls="password" onClick={() => setShow(!show)}>{show ? 'Hide password' : 'Show password'}</button>
          </>
        )}
        {sent && <label>6-digit code from the SMS<input inputMode="numeric" autoComplete="one-time-code" maxLength="6" required {...field('code')} /></label>}
        {error && <p role="alert">{error}</p>}
        <button disabled={busy}>{login ? 'Log in' : sent ? 'Verify code' : 'Send me a code'}</button>
        {sent && <button type="button" onClick={() => { setSent(false); setError(''); }}>Change number or resend</button>}
      </form>
      {login && <p><a href="#reset">Forgot password?</a></p>}
      <p>{!login ? <>Already have an account? <a href="#login">Log in</a></> : <>New here? <a href="#signup">Sign up</a></>}</p>
    </div>
    <StepBar onBack={back} />
    </main>
  );
}
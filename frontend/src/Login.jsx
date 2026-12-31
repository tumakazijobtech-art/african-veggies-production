import { useEffect, useState } from 'react';
import { api } from './api.js';
import StepBar from './StepBar.jsx';
import { savedOrder } from './order.js';
import { NO_INSTITUTION, areasFor } from './locations.js';
import './Login.css';

const STEPS = ['Your details', 'Where you live', 'Verify your phone'];

const Eye = ({ off }) => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
    <circle cx="12" cy="12" r="3" />
    {off && <path d="M4 4l16 16" />}
  </svg>
);

export default function Login({ mode, onDone }) {
  const login = mode === 'login', signup = mode === 'signup';
  const [form, setForm] = useState({ phone: '', name: '', area: '', institution: '', code: '', password: '' });
  const [step, setStep] = useState(1);
  const sent = step === 3;
  const [institutions, setInstitutions] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [show, setShow] = useState(false);
  const field = key => ({ value: form[key], onChange: e => setForm({ ...form, [key]: e.target.value }) });

  // Start fresh when switching between log in, sign up and reset.
  useEffect(() => {
    setStep(1); setError(''); setShow(false);
    setForm(f => ({ ...f, code: '', password: '' }));
  }, [mode]);

  useEffect(() => {
    if (!signup) return;
    api('/locations').then(data => setInstitutions(data.institutions)).catch(err => setError(err.message));
  }, [signup]);

  async function submit(e) {
    e.preventDefault();
    setError('');
    if (signup && step === 1) { setStep(2); return; }
    setBusy(true);
    try {
      if (!login && !sent) { await api('/auth/request-code', { phone: form.phone, mode }); setStep(3); }
      else {
        const { token, user } = await api(login ? '/auth/login' : '/auth/verify-code', { ...form, institution: form.institution === NO_INSTITUTION ? '' : form.institution });
        localStorage.setItem('av-token', token);
        onDone(user);
      }
    } catch (err) { setError(err.message); }
    setBusy(false);
  }

  const previous = () => { setError(''); setStep(signup && step === 3 ? 2 : 1); };

  // Back to the vegetables. The cart is kept.
  const back = () => {
    try { sessionStorage.setItem('av-order', JSON.stringify({ ...savedOrder(), step: 1 })); } catch { /* storage blocked */ }
    location.hash = 'order';
  };

  return (
    <main className="wrap" id="view"><div className="card narrow auth">
      <h1>{login ? 'Log in' : signup ? 'Sign up' : 'Forgot password'}</h1>
      {signup && (
        <div className="steps">
          <p aria-live="polite">Step {step} of 3: {STEPS[step - 1]}</p>
          <progress max="3" value={step} aria-label="Sign up progress" />
        </div>
      )}
      <form onSubmit={submit}>
        {signup && step === 1 && <label>Your name<input autoComplete="name" maxLength="40" required {...field('name')} /></label>}
        {(login || step === 1 || (!signup && sent)) && <label>Phone number<input type="tel" autoComplete="tel" placeholder="0712 345 678" required disabled={sent} {...field('phone')} /></label>}
        {signup && step === 2 && (
          <>
            <label>Institution or university
              <select required value={form.institution} onChange={e => setForm({ ...form, institution: e.target.value, area: '' })}>
                <option value="">Select your institution</option>
                {institutions.map(i => <option key={i._id}>{i.name}</option>)}
                <option>{NO_INSTITUTION}</option>
              </select>
            </label>
            <label>Area of residence
              <select required={areasFor(institutions, form.institution).length > 0} disabled={!form.institution} {...field('area')}>
                <option value="">{form.institution ? 'Select your area' : 'Select an institution first'}</option>
                {areasFor(institutions, form.institution).map(a => <option key={a}>{a}</option>)}
              </select>
            </label>
          </>
        )}
        {sent && <label>6-digit code from the SMS<input inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength="6" required {...field('code')} /></label>}
        {(login || sent) && (
          <>
            <label htmlFor="password">{login ? 'Password' : 'New password (at least 6 characters)'}</label>
            <div className="pw">
              <input id="password" type={show ? 'text' : 'password'} autoCapitalize="none" spellCheck={false} autoComplete={login ? 'current-password' : 'new-password'} minLength={login ? undefined : 6} maxLength="128" required {...field('password')} />
              <button type="button" className="eye" aria-label={show ? 'Hide password' : 'Show password'} aria-controls="password" onClick={() => setShow(!show)}><Eye off={show} /></button>
            </div>
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="actions">
          {!login && step > 1 && <button type="button" disabled={busy} onClick={previous}>Back</button>}
          <button disabled={busy}>{login ? 'Log in' : sent ? 'Verify code' : signup && step === 1 ? 'Continue' : 'Send me a code'}</button>
        </div>
      </form>
      {login && <p><a href="#reset">Forgot password?</a></p>}
      <p>{!login ? <>Already have an account? <a href="#login">Log in</a></> : <>New here? <a href="#signup">Sign up</a></>}</p>
    </div>
    <StepBar onBack={back} />
    </main>
  );
}
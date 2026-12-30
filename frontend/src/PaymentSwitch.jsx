import { useEffect, useState } from 'react';
import { api } from './api.js';

const NAMES = { paystack: 'Paystack', daraja: 'Daraja (M-Pesa)' };

export default function PaymentSwitch() {
  const [settings, setSettings] = useState(null);
  const [message, setMessage] = useState('');

  useEffect(() => { api('/admin/payment-provider').then(setSettings).catch(e => setMessage(e.message)); }, []);

  const choose = async provider => {
    setMessage('');
    try { setSettings(await api('/admin/payment-provider', { provider }, 'PUT')); setMessage('Saved'); }
    catch (e) { setMessage(e.message); }
  };

  return (
    <fieldset>
      <legend>Payment provider</legend>
      {settings?.providers.map(p => (
        <label key={p.id} style={{ display: 'block', padding: '6px 0' }}>
          <input type="radio" name="provider" checked={settings.active === p.id} disabled={!p.ready} onChange={() => choose(p.id)} /> {NAMES[p.id] ?? p.id}{!p.ready && ' (not set up yet)'}
        </label>
      ))}
      {message && <p role="status">{message}</p>}
    </fieldset>
  );
}
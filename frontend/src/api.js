const BASE = import.meta.env.VITE_API_URL || 'http://localhost:3000';

export async function api(path, body, method = body ? 'POST' : 'GET') {
  const token = localStorage.getItem('av-token');
  const res = await fetch(`${BASE}/api${path}`, {
    method,
    headers: { ...(body && { 'Content-Type': 'application/json' }), ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || 'Something went wrong. Try again.'), { status: res.status });
  return data;
}
export const getCatalogue = () => api('/catalogue');

export const requestCode = phone => api('/auth/request-code', { phone });
export const verifyCode = (phone, code, name) => api('/auth/verify-code', { phone, code, name });
export const getMe = () => api('/auth/me');

export const startPayment = order => api('/pay/start', order);
export const verifyPayment = reference => api(`/pay/verify/${encodeURIComponent(reference)}`);

export const getPaymentProvider = () => api('/admin/payment-provider');
export const setPaymentProvider = provider => api('/admin/payment-provider', { provider }, 'PUT');
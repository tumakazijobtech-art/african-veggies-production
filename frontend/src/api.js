const BASE = import.meta.env.VITE_API_URL || 'http://localhost:3000';

export async function api(path, body) {
  const token = localStorage.getItem('av-token');
  const res = await fetch(`${BASE}/api${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { ...(body && { 'Content-Type': 'application/json' }), ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || 'Something went wrong. Try again.'), { status: res.status });
  return data;
}
export const getCatalogue = () => api('/catalogue');

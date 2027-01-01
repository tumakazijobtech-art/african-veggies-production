import express from 'express';
import crypto from 'node:crypto';
import { db } from './db.js';
import { notify } from './notify.js';
import { requireUser, requireRole } from './auth.js';
import { checkLowStock } from './lowstock.js';

const { PAYSTACK_SECRET_KEY, PAYSTACK_WEBHOOK_SECRET } = process.env;

// Each provider can start a payment and check it. Daraja is added here later.
const PROVIDERS = {
  paystack: {
    ready: () => !!PAYSTACK_SECRET_KEY,
    async start({ reference, amount, email }) {
      const data = await paystack('/transaction/initialize', { method: 'POST', body: JSON.stringify({ email, amount: amount * 100, currency: 'KES', reference }) });
      return { accessCode: data.access_code };
    },
    async paid(order) {
      const data = await paystack(`/transaction/verify/${encodeURIComponent(order._id)}`);
      return data.status === 'success' && data.currency === 'KES' && data.amount === order.total * 100;
    }
  },
  daraja: { ready: () => false } // not set up yet
};

async function paystack(path, options = {}) {
  const res = await fetch(`https://api.paystack.co${path}`, { ...options, headers: { Authorization: `Bearer ${PAYSTACK_SECRET_KEY}`, 'Content-Type': 'application/json' } });
  const body = await res.json();
  if (!res.ok || !body.status) throw new Error(`Paystack: ${body.message}`);
  return body.data;
}

const activeProvider = async () => (await db.collection('settings').findOne({ _id: 'payments' }))?.provider ?? 'paystack';

const adminOnly = requireRole('admin');

// Smallest order allowed, in whole shillings. 0 means there is no minimum.
const minOrder = async () => (await db.collection('settings').findOne({ _id: 'orders' }))?.minOrder ?? 0;

// Takes paid vegetables out of stock, oldest harvest first. Returns false if there was not enough.
async function takeStock(order) {
  const oldest = new Date(Date.now() - 2 * 864e5).toLocaleDateString('en-CA', { timeZone: 'Africa/Nairobi' });
  let enough = true;
  for (const item of order.items) {
    let wanted = item.qty;
    const batches = await db.collection('batches').find({ productId: item.productId, outletId: order.outletId, left: { $gt: 0 }, harvested: { $gte: oldest } }).sort({ harvested: 1 }).toArray();
    for (const batch of batches) {
      if (!wanted) break;
      const take = Math.min(wanted, batch.left);
      const done = await db.collection('batches').updateOne({ _id: batch._id, left: { $gte: take } }, { $inc: { left: -take } });
      if (done.modifiedCount) {
        wanted -= take;
        await db.collection('orders').updateOne({ _id: order._id }, { $addToSet: { batchIds: String(batch._id) } });
      }
    }
    if (wanted) enough = false;
  }
  return enough;
}

// Marks an order paid once, however many times it is called.
async function settle(order) {
  if (['paid', 'ready', 'collected'].includes(order.status)) return true;
  if (order.status !== 'pending_payment') return false;
  if (!await PROVIDERS[order.provider].paid(order)) return false;
  const first = await db.collection('orders').updateOne({ _id: order._id, status: 'pending_payment' }, { $set: { status: 'paid', paidAt: new Date() } });
  if (first.modifiedCount && !await takeStock(order)) await db.collection('orders').updateOne({ _id: order._id }, { $set: { shortStock: true } });
  if (first.modifiedCount) { notify(order._id, 'paid'); checkLowStock(); }
  return true;
}

export const payments = express.Router();

payments.post('/pay/start', requireUser, async (req, res) => {
  const { outletId, items, note = '', email, pickupAt, soak } = req.body ?? {};
  const bad = error => res.status(400).json({ error });
  if (typeof email !== 'string' || !/^\S+@\S+\.\S+$/.test(email)) return bad('Enter an email address for your receipt');

  const pickup = pickupAt ? new Date(pickupAt) : null;
  if (pickup && !(pickup > Date.now())) return bad('Choose a pickup time in the future');

  const [outlets, products] = await Promise.all([
    db.collection('outlets').find({ active: true }).toArray(),
    db.collection('products').find({ active: true }).toArray()
  ]);
  const outlet = outlets.find(o => String(o._id) === outletId);
  if (!outlet) return bad('Choose a pickup outlet');

  // The ids of the vegetables the customer wants soaked.
  const soaked = new Set(Array.isArray(soak) ? soak : []);

  // The total comes from our own prices, never from the browser.
  const lines = [];
  for (const [id, qty] of Object.entries(items ?? {})) {
    if (qty === 0) continue;
    const product = products.find(p => String(p._id) === id);
    if (!product || !Number.isInteger(qty) || qty < 1 || qty > 100) return bad('Check your cart and try again');
    lines.push({ productId: product._id, name: product.name, price: product.price, wholesale: product.wholesale, qty, ...(soaked.has(id) && { soak: true }) });
  }
  if (!lines.length) return bad('Your cart is empty');

  // Soaked orders are placed at least a day ahead (Nairobi dates).
  const nairobiDay = date => date.toLocaleDateString('en-CA', { timeZone: 'Africa/Nairobi' });
  if (lines.some(l => l.soak) && !(pickup && nairobiDay(pickup) > nairobiDay(new Date())))
    return bad('Soaked vegetables are ordered a day ahead. Pick a time from tomorrow, or choose Keep it dry.');

  const total = lines.reduce((sum, l) => sum + l.price * l.qty, 0);
  const minimum = await minOrder();
  if (total < minimum) return bad(`The minimum order is KSh ${minimum}. Add KSh ${minimum - total} more.`);

  // Outlet hours are whole hours, Nairobi time (UTC+3).
  if (pickup) {
    const hour = new Date(pickup.getTime() + 3 * 36e5).getUTCHours();
    if (hour < outlet.opens || hour >= outlet.closes) return bad(`Pick a time between ${outlet.opens}:00 and ${outlet.closes}:00`);
  }

  // Do not take money for vegetables the outlet does not have.
  const oldest = new Date(Date.now() - 2 * 864e5).toLocaleDateString('en-CA', { timeZone: 'Africa/Nairobi' });
  for (const line of lines) {
    const batches = await db.collection('batches').find({ productId: line.productId, outletId: String(outlet._id), left: { $gt: 0 }, harvested: { $gte: oldest } }).toArray();
    const left = batches.reduce((sum, b) => sum + b.left, 0);
    if (line.qty > left) return bad(left ? `Only ${left} bunches of ${line.name} left` : `${line.name} is sold out at this outlet`);
  }

  const name = await activeProvider();
  if (!PROVIDERS[name]?.ready()) return res.status(503).json({ error: 'Payments are not available yet' });

  const order = {
    _id: `av-${crypto.randomUUID()}`, userId: req.user._id, outletId: String(outlet._id), items: lines,
    note: String(note).slice(0, 300), total,
    pickupCode: String(crypto.randomInt(100000, 1000000)), ...(pickup && { pickupAt: pickup }),
    provider: name, status: 'pending_payment', createdAt: new Date()
  };
  await db.collection('orders').insertOne(order);
  const started = await PROVIDERS[name].start({ reference: order._id, amount: order.total, email });
  res.json({ reference: order._id, amount: order.total, provider: name, ...started });
});

payments.get('/pay/verify/:reference', requireUser, async (req, res) => {
  const order = await db.collection('orders').findOne({ _id: req.params.reference, userId: req.user._id });
  if (!order) return res.status(404).json({ error: 'Order not found' });
  const paid = await settle(order);
  res.json({ paid, ...(paid && { pickupCode: order.pickupCode }) });
});

const providerList = async () => ({ active: await activeProvider(), providers: Object.entries(PROVIDERS).map(([id, p]) => ({ id, ready: p.ready() })) });

payments.get('/admin/payment-provider', adminOnly, async (req, res) => res.json(await providerList()));

payments.put('/admin/payment-provider', adminOnly, async (req, res) => {
  const name = req.body?.provider;
  if (!Object.hasOwn(PROVIDERS, name ?? '') || !PROVIDERS[name].ready()) return res.status(400).json({ error: 'That provider is not set up yet' });
  await db.collection('settings').updateOne({ _id: 'payments' }, { $set: { provider: name, changedBy: req.user._id, changedAt: new Date() } }, { upsert: true });
  res.json(await providerList());
});

// Public, so the order page can show it before anyone logs in.
payments.get('/min-order', async (req, res) => res.json({ amount: await minOrder() }));

payments.put('/admin/min-order', adminOnly, async (req, res) => {
  const amount = req.body?.amount;
  if (!Number.isInteger(amount) || amount < 0 || amount > 10000) return res.status(400).json({ error: 'Enter whole shillings from 0 to 10000' });
  await db.collection('settings').updateOne({ _id: 'orders' }, { $set: { minOrder: amount, changedBy: req.user._id, changedAt: new Date() } }, { upsert: true });
  res.json({ amount });
});

// Paystack calls this when a payment succeeds, even if the customer has closed the page.
const same = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
const hmac = (key, text) => crypto.createHmac('sha512', key).update(text).digest('hex');

function fromPaystack(req) {
  const raw = req.body.toString('utf8');
  const classic = req.get('x-paystack-signature');
  if (classic && PAYSTACK_SECRET_KEY) return same(classic, hmac(PAYSTACK_SECRET_KEY, raw));
  const parts = (req.get('paystack-signature') ?? '').split(',').map(s => s.split('='));
  const time = parts.find(p => p[0] === 't')?.[1];
  if (!PAYSTACK_WEBHOOK_SECRET || !time || Math.abs(Date.now() / 1000 - time) > 300) return false;
  const expected = hmac(PAYSTACK_WEBHOOK_SECRET, `${time}.${raw}`);
  return parts.some(([k, v]) => k === 'v1' && same(v?.split(':')[1] ?? '', expected));
}

export const paystackWebhook = [express.raw({ type: 'application/json', limit: '100kb' }), async (req, res) => {
  if (!Buffer.isBuffer(req.body) || !fromPaystack(req)) return res.sendStatus(401);
  const reference = JSON.parse(req.body).data?.reference;
  const order = reference && await db.collection('orders').findOne({ _id: reference });
  if (order) await settle(order); // settle() checks with Paystack again before trusting it
  res.sendStatus(200);
}];
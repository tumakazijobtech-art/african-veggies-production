import { Router } from 'express';
import { randomInt, randomUUID } from 'node:crypto';
import { db } from './db.js';
import { notify } from './notify.js';
import { requireUser, requireRole, normalPhone } from './auth.js';
import { welcome } from './welcome.js';

export const manage = Router();
const admin = requireRole('admin'), staff = requireRole('admin', 'outlet');
const col = name => db.collection(name);
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Nairobi' });
const clean = v => String(v ?? '').trim().slice(0, 80);
const fail = (res, error, status = 400) => res.status(status).json({ error });
// Outlet staff only ever see their own outlet.
const scope = user => user.role === 'admin' ? {} : { outletId: user.outletId ?? 'none' };

manage.get('/orders/mine', requireUser, async (req, res) => {
  const orders = await col('orders').find({ userId: req.user._id, status: { $ne: 'pending_payment' } }).project({ 'items.wholesale': 0, payoutId: 0 }).sort({ createdAt: -1 }).limit(30).toArray();
  res.json({ orders });
});

manage.get('/manage/outlets', admin, async (req, res) => res.json({ outlets: await col('outlets').find({ removed: { $ne: true } }).toArray() }));

manage.post('/manage/outlets', admin, async (req, res) => {
  const b = req.body ?? {};
  const outlet = { _id: randomUUID(), name: clean(b.name), area: clean(b.area), location: clean(b.location),
    phone: normalPhone(b.phone), opens: Number(b.opens), closes: Number(b.closes), active: true };
  const hours = Number.isInteger(outlet.opens) && Number.isInteger(outlet.closes) && outlet.opens >= 0 && outlet.closes <= 24 && outlet.opens < outlet.closes;
  if (!outlet.name || !outlet.area || !outlet.location || !outlet.phone || !hours) return fail(res, 'Fill in every field with a valid phone and hours');
  try { await col('outlets').insertOne(outlet); }
  catch (e) { if (e.code === 11000) return fail(res, 'That phone already has an outlet', 409); throw e; }
  res.json({ outlet });
});

manage.put('/manage/outlets/:id', admin, async (req, res) => {
  await col('outlets').updateOne({ _id: req.params.id }, { $set: { active: req.body?.active === true } });
  res.json({ ok: true });
});

manage.post('/manage/staff', admin, async (req, res) => {
  const phone = normalPhone(req.body?.phone), name = clean(req.body?.name), outletId = clean(req.body?.outletId);
  if (!phone || !name || !await col('outlets').findOne({ _id: outletId })) return fail(res, 'Enter a name, phone and outlet');
  try {
    await col('users').updateOne({ phone, role: { $ne: 'admin' } },
      { $set: { role: 'outlet', outletId, name }, $setOnInsert: { _id: randomUUID() } }, { upsert: true });
  } catch (e) { if (e.code === 11000) return fail(res, 'That number belongs to an admin', 409); throw e; }
  welcome(phone, name, 'outlet');
  res.json({ ok: true });
});

manage.post('/manage/stock', staff, async (req, res) => {
  const b = req.body ?? {}, quantity = Number(b.quantity);
  const outletId = req.user.role === 'admin' ? clean(b.outletId) : req.user.outletId;
  const farmName = clean(b.farmName);
  if (!farmName || !Number.isInteger(quantity) || quantity < 1 || quantity > 10000) return fail(res, 'Enter a farm name and a whole number of bunches');
  if (!await col('products').findOne({ _id: clean(b.productId) }) || !await col('outlets').findOne({ _id: outletId })) return fail(res, 'Choose a vegetable and an outlet');
  await col('batches').insertOne({ productId: clean(b.productId), outletId, farmName, harvested: today(), quantity, left: quantity });
  res.json({ ok: true });
});

manage.get('/manage/orders', staff, async (req, res) => {
  const orders = await col('orders').find({ ...scope(req.user), status: { $in: ['paid', 'ready'] } }, { projection: { pickupCode: 0 } }).sort({ createdAt: 1 }).toArray();
  const users = await col('users').find({ _id: { $in: orders.map(o => o.userId) } }).toArray();
  res.json({ orders: orders.map(o => { const u = users.find(x => x._id === o.userId); return { ...o, customer: u?.name, phone: u?.phone }; }) });
});

manage.put('/manage/orders/:id/ready', staff, async (req, res) => {
  const done = await col('orders').updateOne({ _id: req.params.id, status: 'paid', ...scope(req.user) }, { $set: { status: 'ready', readyAt: new Date() } });
  if (!done.modifiedCount) return fail(res, 'Order cannot be marked ready', 409);
  notify(req.params.id, 'ready');
  res.json({ ok: true });
});

manage.put('/manage/orders/:id/collect', staff, async (req, res) => {
  const done = await col('orders').updateOne({ _id: req.params.id, status: 'ready', pickupCode: String(req.body?.code ?? ''), ...scope(req.user) },
    { $set: { status: 'collected', collectedAt: new Date() } });
  done.modifiedCount ? res.json({ ok: true }) : fail(res, 'Wrong pickup code');
});
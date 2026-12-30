import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { db, client } from './db.js';
import { requireRole, normalPhone } from './auth.js';
import { welcome, stockSms } from './welcome.js';

export const farm = Router();
const only = requireRole('admin'), farmer = requireRole('farmer');
const col = name => db.collection(name);
const clean = v => String(v ?? '').trim().slice(0, 80);
const fail = (res, error, status = 400) => res.status(status).json({ error });
const day = date => date.toLocaleDateString('en-CA', { timeZone: 'Africa/Nairobi' });
// Leaves older than 2 days are not sold.
const fresh = d => d >= day(new Date(Date.now() - 2 * 864e5)) && d <= day(new Date());

// Harvests wait here. Nothing is for sale until the admin approves it.
farm.post('/farm/harvests', farmer, async (req, res) => {
  const b = req.body ?? {}, quantity = Number(b.quantity);
  const entry = { farmName: clean(b.farmName), productId: clean(b.productId), outletId: clean(b.outletId), harvested: clean(b.harvested),
    quantity, manure: clean(b.manure), washed: clean(b.washed), transport: clean(b.transport) };
  if (!entry.farmName || !Number.isInteger(quantity) || quantity < 1 || quantity > 1000) return fail(res, 'Enter your farm and 1 to 1000 bunches');
  if (!fresh(entry.harvested)) return fail(res, 'Harvest date must be today or in the last 2 days');
  if (!await col('products').findOne({ _id: entry.productId, active: true }) || !await col('outlets').findOne({ _id: entry.outletId, active: true }))
    return fail(res, 'Choose a vegetable and an outlet');
  await col('submissions').insertOne({ _id: randomUUID(), ...entry, farmerId: req.user._id, status: 'pending', createdAt: new Date() });
  stockSms(req.user._id, entry.productId, quantity, 'received');
  res.json({ ok: true });
});

farm.get('/farm/harvests', farmer, async (req, res) =>
  res.json({ harvests: await col('submissions').find({ farmerId: req.user._id }).sort({ createdAt: -1 }).limit(30).toArray() }));

farm.get('/admin/harvests', only, async (req, res) => {
  const harvests = await col('submissions').find({ status: 'pending' }).sort({ createdAt: 1 }).toArray();
  const farmers = await col('users').find({ _id: { $in: harvests.map(h => h.farmerId) } }).toArray();
  res.json({ harvests: harvests.map(h => ({ ...h, farmer: farmers.find(f => f._id === h.farmerId)?.name })) });
});

farm.put('/admin/harvests/:id', only, async (req, res) => {
  const approve = req.body?.approve === true;
  const session = client.startSession();
  let error = '', decided;
  try {
    // A transaction, so one harvest can never be added to stock twice.
    await session.withTransaction(async () => {
      error = '';
      const h = await col('submissions').findOne({ _id: req.params.id, status: 'pending' }, { session });
      if (!h) { error = 'Already decided'; return; }
      decided = h;
      if (approve && !fresh(h.harvested)) { error = 'This harvest is now too old. Reject it.'; return; }
      await col('submissions').updateOne({ _id: h._id }, { $set: { status: approve ? 'approved' : 'rejected', decidedAt: new Date() } }, { session });
      if (approve) {
        const { productId, outletId, farmName, harvested, quantity, manure, washed, transport } = h;
        await col('batches').insertOne({ productId, outletId, farmName, harvested, quantity, left: quantity, manure, washed, transport }, { session });
      }
    });
  } finally { await session.endSession(); }
  if (error) return fail(res, error, 409);
  stockSms(decided.farmerId, decided.productId, decided.quantity, approve ? 'approved' : 'rejected');
  res.json({ ok: true });
});

farm.post('/admin/farmers', only, async (req, res) => {
  const phone = normalPhone(req.body?.phone), name = clean(req.body?.name);
  if (!phone || !name) return fail(res, 'Enter a name and phone number');
  try {
    await col('users').updateOne({ phone, role: { $ne: 'admin' } },
      { $set: { role: 'farmer', name }, $unset: { outletId: '' }, $setOnInsert: { _id: randomUUID() } }, { upsert: true });
  } catch (e) { if (e.code === 11000) return fail(res, 'That number belongs to an admin', 409); throw e; }
  welcome(phone, name, 'farmer');
  res.json({ ok: true });
});

// Only the YouTube video id is saved, so nothing else can be embedded. Empty removes it.
farm.put('/admin/products/:id/video', only, async (req, res) => {
  const link = String(req.body?.link ?? '').trim();
  const video = link.match(/^https:\/\/(?:www\.|m\.)?(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/))([\w-]{11})(?:[?&#/].*)?$/)?.[1];
  if (link && !video) return fail(res, 'Paste a YouTube video link');
  await col('products').updateOne({ _id: req.params.id }, video ? { $set: { video } } : { $unset: { video: '' } });
  res.json({ ok: true });
});
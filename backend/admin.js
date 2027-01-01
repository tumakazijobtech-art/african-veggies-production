import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { db, client } from './db.js';
import { requireRole } from './auth.js';
import { stockSms } from './welcome.js';
import { lowStock, checkLowStock } from './lowstock.js';

export const admin = Router();
const only = requireRole('admin');
const col = name => db.collection(name);
const clean = v => String(v ?? '').trim().slice(0, 80);
const fail = (res, error, status = 400) => res.status(status).json({ error });
const day = date => date.toLocaleDateString('en-CA', { timeZone: 'Africa/Nairobi' });
const PAID = ['paid', 'ready', 'collected'];

// What the outlet earns. Older orders have no saved wholesale price, so today's price is used.
const share = (order, products) => order.items.reduce((sum, i) =>
  sum + i.qty * (i.wholesale ?? products.find(p => p._id === i.productId)?.wholesale ?? 0), 0);

admin.get('/admin/overview', only, async (req, res) => {
  const [orders, outlets, products, payouts, customers] = await Promise.all([
    col('orders').find({ status: { $in: PAID } }, { projection: { pickupCode: 0 } }).sort({ createdAt: -1 }).toArray(),
    col('outlets').find().toArray(), col('products').find().toArray(), col('payouts').find().toArray(),
    col('users').countDocuments({ role: 'customer' })
  ]);
  const sum = (list, value) => list.reduce((n, x) => n + value(x), 0);
  const sales = sum(orders, o => o.total), outletShare = sum(orders, o => share(o, products));
  const users = await col('users').find({ _id: { $in: orders.slice(0, 100).map(o => o.userId) } }).toArray();
  res.json({
    lowStock: await lowStock(),
    stats: { orders: orders.length, sales, outletShare, margin: sales - outletShare, customers,
      collected: orders.filter(o => o.status === 'collected').length, items: sum(orders, o => sum(o.items, i => i.qty)) },
    payments: outlets.map(outlet => {
      const mine = orders.filter(o => o.outletId === outlet._id);
      return { outletId: outlet._id, name: outlet.name,
        awaiting: sum(mine.filter(o => o.status !== 'collected'), o => share(o, products)),
        due: sum(mine.filter(o => o.status === 'collected' && !o.payoutId), o => share(o, products)),
        paid: sum(payouts.filter(p => p.outletId === outlet._id), p => p.amount) };
    }),
    products,
    outlets: outlets.filter(o => !o.removed),
    farmers: await col('users').find({ role: 'farmer' }, { projection: { name: 1 } }).toArray(),
    orders: orders.slice(0, 100).map(o => ({ id: o._id, total: o.total, status: o.status, pickupAt: o.pickupAt,
      soak: o.items.filter(i => i.soak).map(i => i.name), note: o.note,
      outlet: outlets.find(x => x._id === o.outletId)?.name, customer: users.find(u => u._id === o.userId)?.name }))
  });
});

// Records money you have already sent. It does not send money.
admin.post('/admin/payouts', only, async (req, res) => {
  const outletId = clean(req.body?.outletId), reference = clean(req.body?.reference);
  if (!reference) return fail(res, 'Enter the M-Pesa or bank reference');
  const session = client.startSession();
  let amount = 0;
  try {
    // A transaction, so an order can never be paid out twice.
    await session.withTransaction(async () => {
      amount = 0;
      const due = await col('orders').find({ outletId, status: 'collected', payoutId: { $exists: false } }, { session }).toArray();
      if (!due.length) return;
      const products = await col('products').find({}, { session }).toArray();
      const payoutId = randomUUID();
      amount = due.reduce((n, o) => n + share(o, products), 0);
      await col('orders').updateMany({ _id: { $in: due.map(o => o._id) } }, { $set: { payoutId } }, { session });
      await col('payouts').insertOne({ _id: payoutId, outletId, amount, reference, by: req.user._id, createdAt: new Date() }, { session });
    });
  } finally { await session.endSession(); }
  amount ? res.json({ amount }) : fail(res, 'Nothing is due to this outlet');
});

admin.put('/admin/products/:id', only, async (req, res) => {
  const price = Number(req.body?.price), wholesale = Number(req.body?.wholesale);
  const whole = n => Number.isInteger(n) && n >= 1 && n <= 100000;
  if (!whole(price) || !whole(wholesale) || price < wholesale) return fail(res, 'Use whole shillings, with website price at least the wholesale price');
  await col('products').updateOne({ _id: req.params.id }, { $set: { price, wholesale, active: req.body.active === true } });
  res.json({ ok: true });
});

admin.put('/admin/outlets/:id/area', only, async (req, res) => {
  const area = clean(req.body?.area);
  if (!area) return fail(res, 'Enter an area');
  await col('outlets').updateOne({ _id: req.params.id }, { $set: { area } });
  res.json({ ok: true });
});

admin.post('/admin/stock', only, async (req, res) => {
  const b = req.body ?? {}, count = Number(b.batches), quantity = Number(b.quantity), harvested = clean(b.harvested);
  const farmName = clean(b.farmName), productId = clean(b.productId), outletId = clean(b.outletId);
  if (!farmName || !Number.isInteger(count) || count < 1 || count > 20 || !Number.isInteger(quantity) || quantity < 1 || quantity > 1000)
    return fail(res, 'Enter a farm, 1 to 20 batches and 1 to 1000 bunches each');
  // Older leaves would never show as for sale.
  if (!(harvested >= day(new Date(Date.now() - 2 * 864e5)) && harvested <= day(new Date()))) return fail(res, 'Harvest date must be today or in the last 2 days');
  if (!await col('products').findOne({ _id: productId }) || !await col('outlets').findOne({ _id: outletId })) return fail(res, 'Choose a vegetable and an outlet');
  await col('batches').insertMany(Array.from({ length: count }, () => ({ productId, outletId, farmName, harvested, quantity, left: quantity,
    manure: clean(b.manure), washed: clean(b.washed), transport: clean(b.transport) })));
  // Shows in that farmer's own history.
  if (b.farmerId) await col('submissions').insertOne({ _id: randomUUID(), farmerId: clean(b.farmerId), productId, outletId, farmName, harvested,
    quantity: count * quantity, status: 'approved', addedBy: req.user._id, createdAt: new Date() });
  if (b.farmerId) stockSms(clean(b.farmerId), productId, count * quantity, 'added');
  await checkLowStock(); // notes what has been restocked
  res.json({ ok: true });
});

// How many people one bunch feeds. Empty goes back to the built-in text.
admin.put('/admin/products/:id/serves', only, async (req, res) => {
  const raw = String(req.body?.serves ?? '').trim(), serves = Number(raw);
  if (raw && !(Number.isInteger(serves) && serves >= 1 && serves <= 20))
    return fail(res, 'Enter a whole number from 1 to 20, or leave it empty');
  const result = await col('products').updateOne({ _id: req.params.id },
    raw ? { $set: { serves } } : { $unset: { serves: '' } });
  if (!result.matchedCount) return fail(res, 'Vegetable not found', 404);
  res.json({ ok: true });
});

// Up to 3 picture links per vegetable. An empty list goes back to the built-in pictures.
admin.put('/admin/products/:id/photos', only, async (req, res) => {
  const photos = req.body?.photos;
  const direct = link => {
    try { const u = new URL(link); return u.protocol === 'https:' && u.hostname !== 'ibb.co' && link.length <= 500; }
    catch { return false; }
  };
  if (!Array.isArray(photos) || photos.length > 3 || !photos.every(direct))
    return fail(res, 'Use direct https image links. On ImgBB they start with https://i.ibb.co/');
  await col('products').updateOne({ _id: req.params.id }, { $set: { photos } });
  res.json({ ok: true });
});

// One picture link per pickup point. Empty removes it.
admin.put('/admin/outlets/:id/photo', only, async (req, res) => {
  const photo = String(req.body?.photo ?? '').trim();
  let ok = !photo;
  try { const u = new URL(photo); ok = u.protocol === 'https:' && u.hostname !== 'ibb.co' && photo.length <= 500; } catch { /* not a link */ }
  if (!ok) return fail(res, 'Use a direct https image link. On ImgBB it starts with https://i.ibb.co/');
  await col('outlets').updateOne({ _id: req.params.id }, photo ? { $set: { photo } } : { $unset: { photo: '' } });
  res.json({ ok: true });
});

// The record is kept so old orders and payments still show the name.
admin.delete('/admin/outlets/:id', only, async (req, res) => {
  const id = req.params.id;
  const open = await col('orders').countDocuments({ outletId: id, $or: [
    { status: { $in: ['paid', 'ready'] } }, { status: 'collected', payoutId: { $exists: false } },
    { status: 'pending_payment', createdAt: { $gt: new Date(Date.now() - 36e5) } }] });
  if (open) return fail(res, 'This point has open orders or money due. Suspend it, finish those, then remove it.', 409);
  await col('outlets').updateOne({ _id: id }, { $set: { active: false, removed: true, phone: `removed-${id}` } });
  await col('users').updateMany({ outletId: id, role: 'outlet' }, { $set: { role: 'customer' }, $unset: { outletId: '' } });
  res.json({ ok: true });
});
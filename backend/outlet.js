import { Router } from 'express';
import { db } from './db.js';
import { requireRole } from './auth.js';

export const outlet = Router();
const col = name => db.collection(name);

outlet.get('/outlet/summary', requireRole('outlet'), async (req, res) => {
  // Always the signed-in person's own outlet, never one named by the browser.
  const outletId = req.user.outletId ?? 'none';
  const oldest = new Date(Date.now() - 2 * 864e5).toLocaleDateString('en-CA', { timeZone: 'Africa/Nairobi' });
  const [mine, products, batches, orders, payouts] = await Promise.all([
    col('outlets').findOne({ _id: outletId }),
    col('products').find().toArray(),
    col('batches').find({ outletId, left: { $gt: 0 }, harvested: { $gte: oldest } }).sort({ harvested: 1 }).toArray(),
    col('orders').find({ outletId, status: { $in: ['paid', 'ready', 'collected'] } }, { projection: { pickupCode: 0 } }).sort({ createdAt: -1 }).toArray(),
    col('payouts').find({ outletId }).sort({ createdAt: -1 }).toArray()
  ]);
  const name = id => products.find(p => p._id === id)?.name ?? id;
  // The outlet earns the wholesale price. Older orders without one use today's.
  const share = order => order.items.reduce((sum, i) =>
    sum + i.qty * (i.wholesale ?? products.find(p => p._id === i.productId)?.wholesale ?? 0), 0);
  const total = list => list.reduce((sum, o) => sum + share(o), 0);
  const collected = orders.filter(o => o.status === 'collected');
  res.json({
    outlet: mine && { name: mine.name, area: mine.area },
    earnings: {
      awaiting: total(orders.filter(o => o.status !== 'collected')),
      due: total(collected.filter(o => !o.payoutId)),
      paid: payouts.reduce((sum, p) => sum + p.amount, 0)
    },
    stock: batches.map(b => ({ id: String(b._id), name: name(b.productId), farm: b.farmName, harvested: b.harvested, left: b.left, quantity: b.quantity })),
    collected: collected.slice(0, 20).map(o => ({ id: o._id, date: o.collectedAt, items: o.items.map(i => `${i.qty} ${i.name}`).join(', '), share: share(o), paidOut: !!o.payoutId })),
    payouts: payouts.slice(0, 20).map(p => ({ id: p._id, amount: p.amount, reference: p.reference, date: p.createdAt }))
  });
});
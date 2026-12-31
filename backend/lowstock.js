import { db } from './db.js';
import { sendSms } from './sms.js';
import { normalPhone } from './auth.js';

export const LOW = Number(process.env.LOW_STOCK) || 5; // bunches of one vegetable at one outlet

const day = date => date.toLocaleDateString('en-CA', { timeZone: 'Africa/Nairobi' });

// Low vegetables, grouped by outlet. Only those an outlet has stocked in the last 14 days count.
export async function lowStock() {
  const [outlets, products, batches] = await Promise.all([
    db.collection('outlets').find({ active: true }).toArray(),
    db.collection('products').find({ active: true }).toArray(),
    db.collection('batches').find({ harvested: { $gte: day(new Date(Date.now() - 14 * 864e5)) } }).toArray()
  ]);
  const fresh = day(new Date(Date.now() - 2 * 864e5));
  const left = new Map(); // "outletId|productId" -> bunches still on sale
  for (const b of batches) {
    const key = `${b.outletId}|${b.productId}`;
    left.set(key, (left.get(key) ?? 0) + (b.harvested >= fresh ? b.left : 0));
  }
  return outlets.map(o => ({
    outletId: String(o._id), outlet: o.name,
    items: products.filter(p => left.has(`${o._id}|${p._id}`) && left.get(`${o._id}|${p._id}`) <= LOW)
      .map(p => ({ productId: String(p._id), name: p.name, left: left.get(`${o._id}|${p._id}`) }))
  })).filter(o => o.items.length);
}

async function check() {
  const phone = normalPhone(process.env.ADMIN_PHONE);
  const low = await lowStock();
  const keys = low.flatMap(o => o.items.map(i => `${o.outletId}|${i.productId}`));
  const settings = db.collection('settings');
  const told = new Set((await settings.findOne({ _id: 'lowStock' }))?.keys ?? []);
  // One SMS when something first runs low. It can alert again after restocking.
  if (phone && keys.some(k => !told.has(k))) {
    const lines = low.map(o => ({ outlet: o.outlet, items: o.items.filter(i => !told.has(`${o.outletId}|${i.productId}`)) })).filter(o => o.items.length);
    let text = lines.map(o => `${o.outlet}: ${o.items.map(i => `${i.name} ${i.left}`).join(', ')}`).join('; ');
    if (text.length > 100) text = `check ${lines.map(o => o.outlet).join(', ')}`.slice(0, 100);
    await sendSms(phone, `African Veggies low stock: ${text}. See your dashboard.`); // if this fails, it is tried again
  }
  await settings.updateOne({ _id: 'lowStock' }, { $set: { keys: phone ? keys : [] } }, { upsert: true });
}

// Checks run one after another, so two sales at once cannot send two messages.
let queue = Promise.resolve();
export const checkLowStock = () => (queue = queue.then(check).catch(e => console.error('Low stock check:', e.message)));

// Also hourly, because leaves stop being on sale as they age.
setInterval(checkLowStock, 60 * 60 * 1000).unref();
import express from 'express';
import cors from 'cors';
import { db } from './db.js';
import { manage } from './manage.js';
import { admin } from './admin.js';
import { farm } from './farm.js';
import { outlet } from './outlet.js';
import { ideas } from './ideas.js';
import { trace } from './trace.js';
import { auth } from './auth.js';
import { areas } from './areas.js';
import { payments, paystackWebhook } from './payments.js';

const { FRONTEND_ORIGIN, PORT = 3000 } = process.env;
if (!FRONTEND_ORIGIN) throw new Error('Set FRONTEND_ORIGIN');

// Comma-separated list. Spaces and trailing slashes are removed.
const origins = FRONTEND_ORIGIN.split(',').map(s => s.trim().replace(/\/+$/, '')).filter(Boolean);

const app = express();
app.use(cors({ origin: origins }));

// Render sits one proxy in front, so rate limits see the visitor's address.
app.set('trust proxy', 1);
// Must come before express.json so the signature is checked against the raw body.
app.post('/api/pay/webhook', ...paystackWebhook);
app.use(express.json({ limit: '10kb' }));
app.use('/api/auth', auth);
app.use('/api', payments);
app.use('/api', manage);
app.use('/api', admin);
app.use('/api', farm);
app.use('/api', outlet);
app.use('/api', ideas);
app.use('/api', trace);
app.use('/api', areas);

app.get('/health', async (req, res) => {
  await db.command({ ping: 1 });
  res.json({ ok: true });
});

app.get('/api/catalogue', async (req, res) => {
  // Leaves are sold for up to 2 days after harvest (Nairobi date, YYYY-MM-DD).
  const oldest = new Date(Date.now() - 2 * 864e5).toLocaleDateString('en-CA', { timeZone: 'Africa/Nairobi' });
  const [products, outlets, stock, batches] = await Promise.all([
    db.collection('products').find({ active: true }, { projection: { wholesale: 0, active: 0 } }).sort({ name: 1 }).toArray(),
    // Outlet phone is public: customers call it to confirm the location.
    db.collection('outlets').find({ active: true }, { projection: { active: 0 } }).sort({ area: 1, name: 1 }).toArray(),
    db.collection('batches').aggregate([
      { $match: { left: { $gt: 0 }, harvested: { $gte: oldest } } },
      { $group: { _id: { productId: '$productId', outletId: '$outletId' }, qty: { $sum: '$left' } } }
    ]).toArray(),
    db.collection('batches').find({ left: { $gt: 0 }, harvested: { $gte: oldest } }).sort({ harvested: -1 }).toArray()
  ]);
  res.json({ products, outlets, stock: stock.map(s => ({ ...s._id, qty: s.qty })),
    batches: batches.map(b => ({ _id: String(b._id), productId: b.productId, outletId: b.outletId, date: b.harvested, farm: b.farmName })) });
});

app.use((req, res) => res.status(404).json({ error: 'Not found' }));
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  // Keep client errors (bad JSON, body too large) as 4xx instead of 500.
  const status = err.status >= 400 && err.status < 500 ? err.status : 500;
  console.error(status === 500 ? err : err.message);
  res.status(status).json({ error: status === 500 ? 'Something went wrong' : 'Invalid request' });
});

app.listen(PORT, () => console.log(`API on ${PORT}`));
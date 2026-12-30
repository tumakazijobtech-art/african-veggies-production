// Server file: lets an admin set how many people one bunch feeds.
import express from 'express';
import { db } from './db.js';
import { requireRole } from './auth.js';

export const productInfo = express.Router();

productInfo.put('/admin/products/:id/serves', requireRole('admin'), async (req, res) => {
  const raw = req.body?.serves;
  const serves = raw === '' || raw == null ? null : Number(raw);
  if (serves !== null && !(Number.isInteger(serves) && serves >= 1 && serves <= 20)) return res.status(400).json({ error: 'Enter a whole number from 1 to 20' });
  const done = await db.collection('products').updateOne({ _id: req.params.id }, serves === null ? { $unset: { serves: '' } } : { $set: { serves } });
  if (!done.matchedCount) return res.status(404).json({ error: 'Vegetable not found' });
  res.json({ ok: true });
});
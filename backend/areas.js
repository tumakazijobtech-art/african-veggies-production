import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { db } from './db.js';
import { requireRole } from './auth.js';

export const areas = Router();
const only = requireRole('admin');
const col = db.collection('institutions');
const clean = v => String(v ?? '').trim().slice(0, 80);
const fail = (res, error, status = 400) => res.status(status).json({ error });
const send = async res => res.json({ institutions: await col.find().sort({ name: 1 }).toArray() });

// Public: the sign up form needs this before there is an account.
areas.get('/locations', (req, res) => send(res));

areas.post('/admin/institutions', only, async (req, res) => {
  const name = clean(req.body?.name);
  if (!name) return fail(res, 'Enter the institution name');
  try { await col.insertOne({ _id: randomUUID(), name, areas: [] }); }
  catch (e) { if (e.code === 11000) return fail(res, 'That institution already exists', 409); throw e; }
  await send(res);
});

areas.delete('/admin/institutions/:id', only, async (req, res) => {
  await col.deleteOne({ _id: req.params.id });
  await send(res);
});

areas.post('/admin/institutions/:id/areas', only, async (req, res) => {
  const area = clean(req.body?.area);
  if (!area) return fail(res, 'Enter the area name');
  await col.updateOne({ _id: req.params.id }, { $addToSet: { areas: area } });
  await send(res);
});

areas.delete('/admin/institutions/:id/areas', only, async (req, res) => {
  await col.updateOne({ _id: req.params.id }, { $pull: { areas: clean(req.body?.area) } });
  await send(res);
});
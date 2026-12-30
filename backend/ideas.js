import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { db } from './db.js';
import { requireUser, requireRole, normalPhone } from './auth.js';
import { welcome } from './welcome.js';

export const ideas = Router();
const admin = requireRole('admin'), innovator = requireRole('innovator');
const col = name => db.collection(name);
const clean = (v, max = 80) => String(v ?? '').trim().slice(0, max);
const fail = (res, error, status = 400) => res.status(status).json({ error });
const stageOf = v => [1, 2, 3].includes(Number(v)) ? Number(v) : null;
// Who is interested stays private; only the number is shared with staff.
const counted = list => list.map(({ interested = [], ...idea }) => ({ ...idea, people: interested.length }));

ideas.get('/ideas', async (req, res) => res.json({ ideas: await col('ideas')
  .find({ approved: true }, { projection: { name: 1, vegetable: 1, description: 1, prove: 1, stage: 1 } }).sort({ stage: 1, name: 1 }).toArray() }));

ideas.get('/ideas/interest', requireUser, async (req, res) =>
  res.json({ ids: (await col('ideas').find({ interested: req.user._id }).toArray()).map(i => i._id) }));

ideas.put('/ideas/:id/interest', requireUser, async (req, res) => {
  const change = req.body?.want === true ? { $addToSet: { interested: req.user._id } } : { $pull: { interested: req.user._id } };
  await col('ideas').updateOne({ _id: req.params.id, approved: true }, change);
  res.json({ ok: true });
});

ideas.get('/innovator/ideas', innovator, async (req, res) =>
  res.json({ ideas: counted(await col('ideas').find({ by: req.user._id }).sort({ createdAt: -1 }).toArray()) }));

ideas.post('/innovator/ideas', innovator, async (req, res) => {
  const b = req.body ?? {};
  const idea = { name: clean(b.name), vegetable: clean(b.vegetable), description: clean(b.description, 300), prove: clean(b.prove, 300), stage: stageOf(b.stage) };
  if (!idea.name || !idea.vegetable || !idea.description || !idea.prove || !idea.stage) return fail(res, 'Fill in every field');
  await col('ideas').insertOne({ _id: randomUUID(), ...idea, by: req.user._id, approved: false, interested: [], createdAt: new Date() });
  res.json({ ok: true });
});

ideas.put('/innovator/ideas/:id', innovator, async (req, res) => {
  const stage = stageOf(req.body?.stage);
  if (!stage) return fail(res, 'Choose a stage');
  await col('ideas').updateOne({ _id: req.params.id, by: req.user._id }, { $set: { stage, testNotes: clean(req.body?.testNotes, 1000) } });
  res.json({ ok: true });
});

ideas.get('/admin/ideas', admin, async (req, res) =>
  res.json({ ideas: counted(await col('ideas').find().sort({ approved: 1, createdAt: -1 }).toArray()) }));

ideas.put('/admin/ideas/:id', admin, async (req, res) => {
  await col('ideas').updateOne({ _id: req.params.id }, { $set: { approved: req.body?.approved === true } });
  res.json({ ok: true });
});

ideas.post('/admin/innovators', admin, async (req, res) => {
  const phone = normalPhone(req.body?.phone), name = clean(req.body?.name);
  if (!phone || !name) return fail(res, 'Enter a name and phone number');
  try {
    await col('users').updateOne({ phone, role: { $ne: 'admin' } },
      { $set: { role: 'innovator', name }, $unset: { outletId: '' }, $setOnInsert: { _id: randomUUID() } }, { upsert: true });
  } catch (e) { if (e.code === 11000) return fail(res, 'That number belongs to an admin', 409); throw e; }
  welcome(phone, name, 'innovator');
  res.json({ ok: true });
});
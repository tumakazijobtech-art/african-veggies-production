import { Router } from 'express';
import { createHmac, randomInt, randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { rateLimit } from 'express-rate-limit';
import { db } from './db.js';
import { sendSms } from './sms.js';

const { JWT_SECRET, ADMIN_PHONE } = process.env;
if (!JWT_SECRET || JWT_SECRET.length < 32) throw new Error('Set JWT_SECRET (32+ random characters)');

// Stored as 2547XXXXXXXX or 2541XXXXXXXX.
export function normalPhone(value) {
  const m = String(value ?? '').replace(/[\s-]/g, '').match(/^(?:\+?254|0)([17]\d{8})$/);
  return m && `254${m[1]}`;
}
const users = db.collection('users'), otps = db.collection('otps');
const hash = (phone, code) => createHmac('sha256', JWT_SECRET).update(`${phone}:${code}`).digest('hex');
const publicUser = u => ({ name: u.name, phone: u.phone, role: u.role, outletId: u.outletId });

const admin = normalPhone(ADMIN_PHONE);
if (admin) await users.updateOne({ phone: admin },
  { $set: { role: 'admin' }, $setOnInsert: { _id: randomUUID(), name: 'Admin' } }, { upsert: true });

export async function requireUser(req, res, next) {
  let id;
  try { id = jwt.verify((req.headers.authorization ?? '').slice(7), JWT_SECRET, { algorithms: ['HS256'] }).sub; }
  catch { return res.status(401).json({ error: 'Please log in again' }); }
  // Read from the database each time, so a role change applies at once.
  req.user = await users.findOne({ _id: id });
  if (!req.user) return res.status(401).json({ error: 'Please log in again' });
  next();
}
export const requireRole = (...roles) => [requireUser, (req, res, next) =>
  roles.includes(req.user.role) ? next() : res.status(403).json({ error: 'Not allowed' })];

// Limits protect your SMS credit.
const limit = (max, keyGenerator) => rateLimit({ windowMs: 60 * 60 * 1000, limit: max, ...(keyGenerator && { keyGenerator }),
  message: { error: 'Too many tries. Wait an hour and try again.' } });

export const auth = Router();

auth.post('/request-code', limit(20), limit(5, req => normalPhone(req.body?.phone) || 'invalid'), async (req, res) => {
  const phone = normalPhone(req.body?.phone);
  if (!phone) return res.status(400).json({ error: 'Enter a phone number like 0712 345 678' });
  const code = String(randomInt(100000, 1000000)), now = Date.now();
  try {
    // Matches only if the last code is over a minute old.
    await otps.updateOne({ _id: phone, sentAt: { $lt: new Date(now - 60000) } },
      { $set: { codeHash: hash(phone, code), sentAt: new Date(now), expiresAt: new Date(now + 5 * 60000), tries: 0 } }, { upsert: true });
  } catch (e) {
    if (e.code === 11000) return res.status(429).json({ error: 'Wait a minute before asking for another code' });
    throw e;
  }
  try { await sendSms(phone, `Your African Veggies code is ${code}. It expires in 5 minutes.`); }
  catch (e) {
    console.error(e.message);
    await otps.deleteOne({ _id: phone });
    return res.status(502).json({ error: 'We could not send the SMS. Try again.' });
  }
  res.json({ sent: true });
});

auth.post('/verify-code', limit(30), async (req, res) => {
  const phone = normalPhone(req.body?.phone), code = String(req.body?.code ?? '');
  const name = String(req.body?.name ?? '').trim().slice(0, 40);
  const otp = phone && await otps.findOneAndUpdate(
    { _id: phone, expiresAt: { $gt: new Date() }, tries: { $lt: 5 } }, { $inc: { tries: 1 } });
  if (!otp || otp.codeHash !== hash(phone, code)) return res.status(400).json({ error: 'That code is wrong or has expired' });
  let user = await users.findOne({ phone });
  if (!user && !name) return res.status(400).json({ error: 'New here? Enter your name, then verify again.' });
  // A code works once.
  const used = await otps.deleteOne({ _id: phone, codeHash: otp.codeHash });
  if (!used.deletedCount) return res.status(400).json({ error: 'That code has already been used' });
  if (!user) {
    user = { _id: randomUUID(), phone, name, role: 'customer' };
    await users.insertOne(user);
  }
  res.json({ token: jwt.sign({ sub: user._id }, JWT_SECRET, { expiresIn: '7d' }), user: publicUser(user) });
});

auth.get('/me', requireUser, (req, res) => res.json({ user: publicUser(req.user) }));

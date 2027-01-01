import { Router } from 'express';
import { createHmac, randomBytes, randomInt, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import jwt from 'jsonwebtoken';
import { rateLimit } from 'express-rate-limit';
import { db } from './db.js';
import { sendSms } from './sms.js';
import { welcomeCustomer } from './welcome.js';

const { JWT_SECRET, ADMIN_PHONE } = process.env;
if (!JWT_SECRET || JWT_SECRET.length < 32) throw new Error('Set JWT_SECRET (32+ random characters)');

// Stored as 2547XXXXXXXX or 2541XXXXXXXX.
export function normalPhone(value) {
  const m = String(value ?? '').replace(/[\s-]/g, '').match(/^(?:\+?254|0)([17]\d{8})$/);
  return m && `254${m[1]}`;
}
const users = db.collection('users'), otps = db.collection('otps');
const hash = (phone, code) => createHmac('sha256', JWT_SECRET).update(`${phone}:${code}`).digest('hex');
const derive = promisify(scrypt);
const hashPassword = async (password, salt = randomBytes(16).toString('hex')) => `${salt}:${(await derive(password, salt, 32)).toString('hex')}`;
const passwordMatches = async (password, stored) => timingSafeEqual(Buffer.from(await hashPassword(password, stored.split(':')[0])), Buffer.from(stored));
const validPassword = password => password.length >= 6 && password.length <= 128;
const session = user => ({ token: jwt.sign({ sub: user._id }, JWT_SECRET, { expiresIn: '7d' }), user: publicUser(user) });
const publicUser = u => ({ name: u.name, phone: u.phone, role: u.role, outletId: u.outletId,
  institution: u.institution, area: u.area });

// Accepts only areas the admin has listed. Returns null if the choice is not valid.
async function chosenLocation(body) {
  const institution = String(body?.institution ?? ''), area = String(body?.area ?? '');
  const list = await db.collection('institutions').find(institution ? { name: institution } : {}).toArray();
  if (institution && !list.length) return null;
  const allowed = list.flatMap(i => i.areas);
  // Nothing listed yet, so sign up still works.
  if (!allowed.length) return { institution, area: '' };
  return allowed.includes(area) ? { institution, area } : null;
}

// SMS credit limits over 24 hours. Kept in the database so a restart does not reset them.
const sends = db.collection('codeSends');
await sends.createIndex({ createdAt: 1 }, { expireAfterSeconds: 86400 });
const PER_PHONE = 3, PER_SITE = Number(process.env.SMS_DAILY_LIMIT) || 100;

const admin = normalPhone(ADMIN_PHONE);
if (admin) {
  // With ADMIN_PASSWORD set, the admin can log in straight away, without an SMS.
  const password = process.env.ADMIN_PASSWORD ?? '';
  await users.updateOne({ phone: admin },
    { $set: { role: 'admin', ...(validPassword(password) && { passwordHash: await hashPassword(password) }) }, $setOnInsert: { _id: randomUUID(), name: 'Admin' } }, { upsert: true });
  console.log(`Admin account ready${validPassword(password) ? ' with ADMIN_PASSWORD' : ''}`);
} else console.warn('No admin: set ADMIN_PHONE like 0712345678');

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
  // Checked before sending, so no SMS credit is spent on the wrong screen.
  // Any other value could be used to skip the checks below.
  if (!['signup', 'reset'].includes(req.body.mode)) return res.status(400).json({ error: 'Choose Sign up or Forgot password' });
  const exists = await users.findOne({ phone });
  if (req.body.mode === 'signup' && exists?.passwordHash) return res.status(409).json({ error: 'You already have an account. Log in instead.' });
  if (req.body.mode === 'reset' && !exists) return res.status(404).json({ error: 'No account for that number. Sign up first.' });
  const since = { $gt: new Date(Date.now() - 864e5) };
  if (await sends.countDocuments({ phone, createdAt: since }) >= PER_PHONE)
    return res.status(429).json({ error: 'You have used all 3 codes for today. Try again tomorrow.' });
  if (await sends.countDocuments({ createdAt: since }) >= PER_SITE)
    return res.status(429).json({ error: 'We cannot send more codes today. Try again tomorrow.' });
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
  await sends.insertOne({ phone, createdAt: new Date() });
  res.json({ sent: true });
});

auth.post('/verify-code', limit(30), async (req, res) => {
  const phone = normalPhone(req.body?.phone), code = String(req.body?.code ?? '');
  const name = String(req.body?.name ?? '').trim().slice(0, 40);
  const password = String(req.body?.password ?? '');
  if (!validPassword(password)) return res.status(400).json({ error: 'Use a password of at least 6 characters' });
  const otp = phone && await otps.findOneAndUpdate(
    { _id: phone, expiresAt: { $gt: new Date() }, tries: { $lt: 5 } }, { $inc: { tries: 1 } });
  if (!otp || otp.codeHash !== hash(phone, code)) return res.status(400).json({ error: 'That code is wrong or has expired' });
  let user = await users.findOne({ phone });
  if (!user && !name) return res.status(400).json({ error: 'New here? Enter your name, then verify again.' });
  // Checked before the code is used up, so the customer can try again. Password resets send no area.
  const location = !user || req.body.area ? await chosenLocation(req.body) : {};
  if (!location) return res.status(400).json({ error: 'Choose your institution and area again' });
  // A code works once.
  const used = await otps.deleteOne({ _id: phone, codeHash: otp.codeHash });
  if (!used.deletedCount) return res.status(400).json({ error: 'That code has already been used' });
  const passwordHash = await hashPassword(password);
  if (user) {
    await users.updateOne({ _id: user._id }, { $set: { passwordHash, ...location } });
    Object.assign(user, location);
  } else {
    user = { _id: randomUUID(), phone, name, role: 'customer', passwordHash, ...location };
    await users.insertOne(user);
    welcomeCustomer(phone, name);
  }
  res.json(session(user));
});

// No SMS here. Only failed tries count towards the limit.
const failures = (max, keyGenerator) => rateLimit({ windowMs: 60 * 60 * 1000, limit: max, skipSuccessfulRequests: true,
  ...(keyGenerator && { keyGenerator }), message: { error: 'Too many tries. Wait an hour and try again.' } });

auth.post('/login', failures(30), failures(5, req => normalPhone(req.body?.phone) || 'invalid'), async (req, res) => {
  const phone = normalPhone(req.body?.phone), password = String(req.body?.password ?? '');
  const user = phone && await users.findOne({ phone });
  if (!user?.passwordHash || !validPassword(password) || !await passwordMatches(password, user.passwordHash))
    return res.status(401).json({ error: 'Wrong phone number or password. Choose Forgot password if you need a new one.' });
  res.json(session(user));
});

// For customers who move. Uses the same checks as sign up.
auth.put('/me/area', requireUser, async (req, res) => {
  const location = await chosenLocation(req.body);
  if (!location) return res.status(400).json({ error: 'Choose your institution and area again' });
  await users.updateOne({ _id: req.user._id }, { $set: location });
  res.json({ user: publicUser({ ...req.user, ...location }) });
});

auth.get('/me', requireUser, (req, res) => res.json({ user: publicUser(req.user) }));
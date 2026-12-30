import { db } from './db.js';
import { sendSms } from './sms.js';

const ROLES = { outlet: 'outlet staff', farmer: 'a farmer', innovator: 'an innovator' };
const { APP_URL, FRONTEND_ORIGIN = '' } = process.env;
const link = (APP_URL || FRONTEND_ORIGIN.split(',')[0]).trim();

// Never throws, so an SMS problem cannot undo what was just saved.
async function text(phone, kind, message) {
  let status = 'sent';
  try { await sendSms(phone, `African Veggies: ${message}`); }
  catch (e) { status = 'failed'; console.error(e.message); }
  await db.collection('smsLog').insertOne({ phone, kind, status, createdAt: new Date() }).catch(e => console.error(e.message));
}
const first = name => name.split(' ')[0];

export const welcome = (phone, name, role) => text(phone, 'welcome',
  `Hi ${first(name)}, you are added as ${ROLES[role]}. Open ${link}, tap Log in, then Forgot password. Enter this number, then use the SMS code to set your password.`);

export const welcomeCustomer = (phone, name) => text(phone, 'welcome',
  `Karibu ${first(name)}! Your account is ready. Order fresh kienyeji greens and collect on campus. Add something green.`);

const MESSAGES = {
  received: what => `we received your ${what}. We will text you once it is checked.`,
  approved: what => `your ${what} is approved and now on sale. Asante!`,
  rejected: what => `your ${what} was not approved. Please contact us for details.`,
  added: what => `your ${what} has been added to stock for you.`
};

// Tells a farmer what happened to their stock.
export async function stockSms(farmerId, productId, quantity, kind) {
  try {
    const [farmer, product] = await Promise.all([
      db.collection('users').findOne({ _id: farmerId, role: 'farmer' }),
      db.collection('products').findOne({ _id: productId })
    ]);
    if (farmer) await text(farmer.phone, `stock-${kind}`, MESSAGES[kind](`${quantity} bunches of ${product?.name ?? productId}`));
  } catch (e) { console.error('SMS not sent:', e.message); }
}
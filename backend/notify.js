import { db } from './db.js';
import { sendSms } from './sms.js';

const messages = {
  paid: (o, place) => `African Veggies: payment of KSh ${o.total} received. Your pickup code is ${o.pickupCode}. Collect from ${place}.`,
  ready: (o, place) => `African Veggies: your order is ready at ${place}. Show pickup code ${o.pickupCode}.`
};

// Never throws, so an SMS problem cannot break a payment or a dashboard action.
export async function notify(orderId, kind) {
  try {
    const order = await db.collection('orders').findOne({ _id: orderId });
    const user = order && await db.collection('users').findOne({ _id: order.userId });
    if (!user) return;
    const outlet = await db.collection('outlets').findOne({ _id: order.outletId });
    const entry = { orderId, kind, phone: user.phone };
    // The unique index on smsLog rejects a second copy of the same message.
    await db.collection('smsLog').insertOne({ ...entry, status: 'sending', createdAt: new Date() });
    let status = 'sent';
    try { await sendSms(user.phone, messages[kind](order, outlet?.name ?? 'your pickup outlet')); }
    catch (e) { status = 'failed'; console.error(e.message); }
    await db.collection('smsLog').updateOne(entry, { $set: { status } });
  } catch (e) {
    if (e.code !== 11000) console.error('SMS not sent:', e.message);
  }
}

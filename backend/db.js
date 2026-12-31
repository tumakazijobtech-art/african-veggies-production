import { MongoClient } from 'mongodb';

const { MONGODB_URI } = process.env;
if (!MONGODB_URI) throw new Error('Set MONGODB_URI');

export const client = new MongoClient(MONGODB_URI);
await client.connect();
export const db = client.db('african_veggies');

// Money is whole Kenyan shillings. The database rejects documents that break these rules.
const text = { bsonType: 'string', minLength: 1 };
const whole = (minimum = 0) => ({ bsonType: ['int', 'long'], minimum });
const rules = {
  outlets: { required: ['name', 'area', 'location', 'phone', 'opens', 'closes', 'active'],
    properties: { name: text, area: text, location: text, phone: text, opens: whole(), closes: whole(1), active: { bsonType: 'bool' } } },
  users: { required: ['phone', 'name', 'role'],
    properties: { phone: text, name: text, role: { enum: ['customer', 'outlet', 'farmer', 'innovator', 'admin'] }, outletId: text } },
  otps: { required: ['codeHash', 'expiresAt', 'tries'], properties: { codeHash: text, expiresAt: { bsonType: 'date' }, tries: whole() } },
  products: { required: ['name', 'english', 'unit', 'price', 'wholesale', 'active'],
    properties: { name: text, english: text, unit: text, price: whole(1), wholesale: whole(1), active: { bsonType: 'bool' } } },
  batches: { required: ['productId', 'outletId', 'farmName', 'harvested', 'quantity', 'left'],
    properties: { productId: text, outletId: text, farmName: text, harvested: text, quantity: whole(1), left: whole() } },
  orders: { required: ['userId', 'outletId', 'status', 'items', 'total', 'pickupCode', 'createdAt'],
    properties: { status: { enum: ['pending_payment', 'paid', 'ready', 'collected', 'cancelled'] },
      items: { bsonType: 'array', minItems: 1 }, total: whole(1), pickupAt: { bsonType: 'date' }, createdAt: { bsonType: 'date' } } },
  institutions: { required: ['name', 'areas'], properties: { name: text, areas: { bsonType: 'array', items: text } } },
  smsLog: { required: ['phone', 'kind', 'status', 'createdAt'], properties: { phone: text, kind: text, status: text } }
};

const existing = new Set((await db.listCollections({}, { nameOnly: true }).toArray()).map(c => c.name));
for (const [name, schema] of Object.entries(rules)) {
  const validator = { $jsonSchema: { bsonType: 'object', ...schema } };
  if (existing.has(name)) await db.command({ collMod: name, validator });
  else await db.createCollection(name, { validator });
}

await Promise.all([
  db.collection('outlets').createIndex({ phone: 1 }, { unique: true }),
  db.collection('users').createIndex({ phone: 1 }, { unique: true }),
  db.collection('institutions').createIndex({ name: 1 }, { unique: true }),
  // Old login codes delete themselves.
  db.collection('otps').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
  db.collection('batches').createIndex({ outletId: 1, productId: 1, harvested: 1 }),
  db.collection('orders').createIndex({ paymentRef: 1 }, { unique: true, sparse: true }),
  db.collection('orders').createIndex({ outletId: 1, status: 1 }),
  // Stops the same SMS being recorded twice for one order.
  db.collection('smsLog').createIndex({ orderId: 1, kind: 1, phone: 1 }, { unique: true, partialFilterExpression: { orderId: { $exists: true } } })
]);

// Adds the vegetables once. Prices you change later are not overwritten.
const vegetables = [
  ['managu', 'Managu', 'African nightshade', 40, 25], ['terere', 'Terere (Mchicha)', 'Amaranth', 35, 20],
  ['sukuma', 'Sukuma wiki', 'Collard greens', 30, 18], ['saget', 'Saget', 'Spider plant', 45, 30],
  ['kunde', 'Kunde', 'Cowpea leaves', 40, 25], ['mrenda', 'Mrenda', 'Jute mallow', 40, 25]
];
await db.collection('products').bulkWrite(vegetables.map(([_id, name, english, price, wholesale]) => ({
  updateOne: { filter: { _id }, update: { $setOnInsert: { name, english, unit: 'bunch', price, wholesale, active: true } }, upsert: true }
})));
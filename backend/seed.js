// TEST DATA ONLY. Outlet phones, farms and people are made up.
//   node --env-file=.env seed.js          adds it (run again for fresh stock)
//   node --env-file=.env seed.js remove   takes it out
import { randomBytes, scryptSync } from 'node:crypto';
import { db, client } from './db.js';

const col = name => db.collection(name);
const outlets = [
  ['seed-p1', 'Charlos Restaurant', 'Main Gate', '254700000101'], ['seed-p2', 'Shirikisho Hotel', 'Main Gate', '254700000102'],
  ['seed-p3', 'Shalom Hotel', 'Hostels', '254700000103'], ['seed-p4', 'Glory Cafe', 'Hostels', '254700000104'],
  ['seed-p5', 'Mimshack Hotel', 'Town Centre', '254700000105']
];
const farms = ['Wanjiru Family Shamba', 'Otieno Green Plots', 'Chebet Highland Farm'];
const people = [
  ['seed-staff', 'Test Outlet Staff', '254700000201', 'outlet', 'seed-p1'],
  ['seed-farmer', 'Test Farmer', '254700000202', 'farmer'],
  ['seed-innovator', 'Test Innovator', '254700000203', 'innovator'],
  ['seed-customer', 'Test Customer', '254700000204', 'customer']
];
const ideas = [
  ['Washed and cut packs', 'Any vegetable', 1, 'Leaves washed and cut, ready for the pan.', 'Safe wash water and days it stays fresh'],
  ['Mixed kienyeji pack', 'Managu, terere, saget, kunde', 1, 'Bitter and mild greens in one pack.', 'Which mixes students like'],
  ['Solar-dried managu', 'Managu', 2, 'Leaves dried in a covered solar dryer.', 'Moisture, germs and taste after soaking'],
  ['Leaf powder sachets', 'Any vegetable', 2, 'Milled dry leaves for stews or porridge.', 'Germs, grit, metals and how much to use'],
  ['Fermented saget', 'Saget', 2, 'Salted leaves soured under control.', 'Acidity, germs, salt level and taste'],
  ['Jute mallow leaf tea', 'Mrenda', 3, 'Dried leaves steeped as a tea.', 'Safety, taste and permitted wording']
];

// Clear earlier seed data first, including the old test outlet.
const ids = [...outlets.map(o => o[0]), 'test-outlet'];
await col('batches').deleteMany({ outletId: { $in: ids } });
await col('outlets').deleteMany({ _id: { $in: ids } });
await col('users').deleteMany({ _id: { $in: people.map(p => p[0]) } });
await col('ideas').deleteMany({ _id: /^seed-/ });

if (process.argv[2] === 'remove') console.log('Seed data removed');
else {
  const password = process.env.SEED_PASSWORD ?? '';
  if (password.length < 8) console.log('No test accounts: set SEED_PASSWORD (8+ characters) in .env and run again');

  await col('outlets').insertMany(outlets.map(([_id, name, area, phone]) =>
    ({ _id, name, area, location: 'Ask for African Veggies at the counter', phone, opens: 8, closes: 19, active: true })));

  const harvested = new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Nairobi' });
  const products = await col('products').find({ active: true, _id: { $ne: 'sukuma' } }).toArray();
  await col('batches').insertMany(outlets.flatMap(([outletId], o) => products.map((p, i) => ({
    productId: p._id, outletId, farmName: farms[(o + i) % farms.length], harvested, quantity: 20, left: 20,
    manure: 'Composted manure', washed: 'Rinsed in treated water', transport: 'Covered crates, van'
  }))));

  if (password.length >= 8) {
    await col('users').insertMany(people.map(([_id, name, phone, role, outletId]) => {
      // Same format as auth.js: salt:hash
      const salt = randomBytes(16).toString('hex');
      return { _id, name, phone, role, ...(outletId && { outletId }), passwordHash: `${salt}:${scryptSync(password, salt, 32).toString('hex')}` };
    }));
  }

  await col('ideas').insertMany(ideas.map(([name, vegetable, stage, description, prove], i) => ({
    _id: `seed-idea-${i}`, name, vegetable, stage, description, prove, by: 'seed-innovator', approved: true, interested: [], createdAt: new Date()
  })));
  console.log(`Added ${outlets.length} outlets, ${outlets.length * products.length} batches and ${ideas.length} ideas`);
}
await client.close();
import { Router } from 'express';
import { db } from './db.js';

export const trace = Router();
const col = name => db.collection(name);

// A batch code is "AV-" and the last 8 characters of the batch id, so old batches have one too.
trace.get('/trace/:code', async (req, res) => {
  const tail = req.params.code.trim().toLowerCase().match(/^(?:av-?)?([0-9a-f]{8})$/)?.[1];
  if (!tail) return res.status(400).json({ error: 'Enter a code like AV-1A2B3C4D' });
  const [b] = await col('batches').aggregate([
    { $match: { $expr: { $eq: [{ $substrCP: [{ $toString: '$_id' }, 16, 8] }, tail] } } },
    { $sort: { _id: -1 } }, { $limit: 1 }
  ]).toArray();
  if (!b) return res.status(404).json({ error: 'No batch has that code' });
  const [product, outlet] = await Promise.all([col('products').findOne({ _id: b.productId }), col('outlets').findOne({ _id: b.outletId })]);
  res.json({ code: `AV-${tail.toUpperCase()}`, vegetable: product?.name ?? b.productId, farm: b.farmName, harvested: b.harvested,
    outlet: outlet && `${outlet.name}, ${outlet.area}`, manure: b.manure, washed: b.washed, transport: b.transport });
});
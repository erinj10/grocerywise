import connectDB from '../config/connectDB.js';
import OrderModel from '../models/order.model.js';

async function run() {
  await connectDB();
  // Aggregate counts by paymentMethod, treating null/empty as "<missing>"
  const pipeline = [
    { $project: { pm: { $cond: [ { $or: [ { $eq: ['$paymentMethod', null] }, { $eq: ['$paymentMethod', ''] } ] }, '<missing>', '$paymentMethod' ] } } },
    { $group: { _id: '$pm', count: { $sum: 1 } } },
    { $sort: { count: -1 } }
  ];

  const results = await OrderModel.aggregate(pipeline).allowDiskUse(true);
  console.log('Payment method distribution:');
  for (const r of results) {
    console.log(`  ${r._id}: ${r.count}`);
  }
  // Also print a sample of orders that are missing paymentMethod
  const missing = await OrderModel.find({ $or: [ { paymentMethod: { $exists: false } }, { paymentMethod: null }, { paymentMethod: '' } ] }).limit(10).lean();
  console.log(`\nSample orders with missing paymentMethod (showing up to 10): ${missing.length}`);
  for (const o of missing) {
    console.log(`  id=${o._id} orderId=${o.orderId || o.orderNumber || '<none>'} createdAt=${o.createdAt}`);
  }
  process.exit(0);
}

run().catch(err => {
  console.error('report-payment-methods error', err?.message || err);
  process.exit(1);
});

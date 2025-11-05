import connectDB from '../config/connectDB.js';
import OrderModel from '../models/order.model.js';

async function run() {
  await connectDB();
  // Accept new method from command line or fallback to 'other'
  const arg = process.argv[2];
  const newMethod = (arg && String(arg).trim()) ? String(arg).trim().toLowerCase() : (process.env.PAYMENT_METHOD_DEFAULT || 'other');
  console.log('Setting missing/empty paymentMethod ->', newMethod);

  const filter = { $or: [ { paymentMethod: { $exists: false } }, { paymentMethod: null }, { paymentMethod: '' } ] };
  const update = { $set: { paymentMethod: newMethod } };
  const res = await OrderModel.updateMany(filter, update);
  console.log(`Matched ${res.matchedCount || res.n || 0}, modified ${res.modifiedCount || res.nModified || 0}`);
  process.exit(0);
}

run().catch(err => {
  console.error('fix-payment-methods error', err?.message || err);
  process.exit(1);
});

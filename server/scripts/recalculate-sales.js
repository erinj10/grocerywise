import connectDB from '../config/connectDB.js';
import ProductModel from '../models/product.model.js';
import OrderModel from '../models/order.model.js';

async function recalculateSales() {
  await connectDB();

  console.log('Starting sales recalculation...');

  // Reset all product sales to 0 first
  await ProductModel.updateMany({}, { $set: { sales: 0 } });
  console.log('Reset all product sales to 0');

  // Aggregate sales from non-cancelled orders
  const salesPipeline = [
    {
      $match: {
        orderStatus: { $ne: 'cancelled' }
      }
    },
    {
      $unwind: '$items'
    },
    {
      $group: {
        _id: '$items.productId',
        totalSold: { $sum: '$items.qty' }
      }
    }
  ];

  const salesResults = await OrderModel.aggregate(salesPipeline);

  console.log(`Found ${salesResults.length} products with sales`);

  // Update each product's sales count
  for (const result of salesResults) {
    const productId = result._id;
    const totalSold = result.totalSold;

    if (productId && totalSold > 0) {
      try {
        await ProductModel.findByIdAndUpdate(productId, { $set: { sales: totalSold } });
        console.log(`Updated product ${productId}: sales = ${totalSold}`);
      } catch (e) {
        console.error(`Failed to update product ${productId}`, e.message);
      }
    }
  }

  console.log('Sales recalculation completed');
  process.exit(0);
}

recalculateSales().catch(err => {
  console.error('Recalculation error', err.message);
  process.exit(1);
});
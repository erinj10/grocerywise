#!/usr/bin/env node
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import connectDB from '../config/connectDB.js';
import OrderModel from '../models/order.model.js';

dotenv.config();

async function run() {
  try {
    await connectDB();
    console.log('Connected to DB — running metrics diagnostic...\n');

    const subtotalAgg = await OrderModel.aggregate([
      { $unwind: { path: '$items', preserveNullAndEmptyArrays: true } },
      { $project: { itemTotal: { $multiply: [{ $ifNull: ['$items.price', 0] }, { $ifNull: ['$items.qty', 0] }] } } },
      { $group: { _id: null, subtotal: { $sum: '$itemTotal' } } }
    ]);
    const subtotal = subtotalAgg && subtotalAgg[0] && subtotalAgg[0].subtotal ? subtotalAgg[0].subtotal : 0;

    const shippingAgg = await OrderModel.aggregate([
      { $group: { _id: null, shipping: { $sum: { $ifNull: ['$shippingFee', 0] } } } }
    ]);
    const shipping = shippingAgg && shippingAgg[0] && shippingAgg[0].shipping ? shippingAgg[0].shipping : 0;

    const taxAgg = await OrderModel.aggregate([
      { $group: { _id: null, tax: { $sum: { $ifNull: ['$tax', 0] } } } }
    ]);
    const tax = taxAgg && taxAgg[0] && taxAgg[0].tax ? taxAgg[0].tax : 0;

    const refundedAgg = await OrderModel.aggregate([
      { $group: { _id: null, refunded: { $sum: { $ifNull: ['$refundedAmount', 0] } } } }
    ]);
    const refunded = refundedAgg && refundedAgg[0] && refundedAgg[0].refunded ? refundedAgg[0].refunded : 0;

    const totalOrders = await OrderModel.countDocuments({});
    const ordersWithShipping = await OrderModel.countDocuments({ shippingFee: { $gt: 0 } });
    const ordersWithTax = await OrderModel.countDocuments({ tax: { $gt: 0 } });
    const ordersEmptyItemsWithShipping = await OrderModel.countDocuments({ $or: [ { items: { $exists: false } }, { items: { $size: 0 } } ], shippingFee: { $gt: 0 } });

    console.log(JSON.stringify({
      subtotal,
      shipping,
      tax,
      refunded,
      revenue: subtotal + shipping + tax - refunded,
      totalOrders,
      ordersWithShipping,
      ordersWithTax,
      ordersEmptyItemsWithShipping
    }, null, 2));

    console.log('\nSample orders with shipping > 0 (latest 5):');
    const samples = await OrderModel.find({ shippingFee: { $gt: 0 } }).sort({ createdAt: -1 }).limit(5).lean();
    console.log(samples.map(o => ({
      _id: o._id,
      orderNumber: o.orderNumber,
      itemsCount: (o.items || []).length,
      subtotalComputed: (o.items || []).reduce((s, it) => s + ((it.price || 0) * (it.qty || 0)), 0),
      shippingFee: o.shippingFee,
      tax: o.tax,
      totalAmount: o.totalAmount
    })));

  } catch (e) {
    console.error('Diagnostic failed', e);
  } finally {
    try { await mongoose.disconnect(); } catch (e) {}
    process.exit(0);
  }
}

run();

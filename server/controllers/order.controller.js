import OrderModel from '../models/order.model.js';
import sendEmailFun from '../config/sendEmail.js';
import OrderConfirmationEmail from '../utils/orderConfirmationTemplate.js';
import UserModel from '../models/user.model.js';
import ProductModel from '../models/product.model.js';
import mongoose from 'mongoose';
import { io } from '../socket.js';
import { computeMetricsRaw } from './admin.metrics.controller.js';
import { invalidateMetricsCache } from '../utils/metricsCache.js';
import generateOrderNumber from '../utils/generateOrderNumber.js';

// GET /api/orders
export async function getOrdersForUser(req, res) {
  try {
    const userId = req.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const orders = await OrderModel.find({ userId }).sort({ createdAt: -1 }).lean();
    return res.json({ data: orders, count: orders.length });
  } catch (err) {
    console.error('getOrdersForUser error', err?.message || err);
    return res.status(500).json({ error: err?.message || 'Failed to fetch orders' });
  }
}

// GET /api/orders/:id
export async function getOrderById(req, res) {
  try {
    const userId = req.userId;
    const id = req.params.id;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    if (!id) return res.status(400).json({ error: 'Missing order id' });

    const order = await OrderModel.findOne({ _id: id, userId }).lean();
    if (!order) return res.status(404).json({ error: 'Order not found' });
    return res.json({ data: order });
  } catch (err) {
    console.error('getOrderById error', err?.message || err);
    return res.status(500).json({ error: err?.message || 'Failed to fetch order' });
  }
}

// POST /api/orders - create an order for authenticated user (used for COD)
export async function createOrderForUser(req, res) {
  try {
    const userId = req.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  const { cartId = null, addressId = null, totalAmount = null, items = [], paymentMethod = 'cod', shippingAddress = null, shippingFee = 0, tax = 0 } = req.body || {};
    // Log incoming amounts for diagnostics so we can confirm the server received shipping and tax
    try {
      console.log(`[orders] createOrderForUser payload - user:${userId} totalAmount:${totalAmount} shippingFee:${shippingFee} tax:${tax} items:${(items || []).length}`);
    } catch (e) {}

    // Generate an orderId (internal unique id) and a friendly orderNumber for display
    const orderId = `ord_${Date.now().toString(36)}_${Math.floor(Math.random() * 9000 + 1000)}`;
    const orderNumber = generateOrderNumber();

    const orderDoc = new OrderModel({
      userId,
      cartId,
      orderId,
      orderNumber,
      addressId,
      paymentId: null,
      totalAmount: totalAmount || null,
      shippingFee: shippingFee || 0,
      tax: tax || 0,
      refundedAmount: 0,
      orderStatus: paymentMethod === 'cod' ? 'pending' : 'processing',
      paymentMethod,
      items: Array.isArray(items) ? items : [],
      shippingAddress: shippingAddress || {},
    });

    await orderDoc.save();
      // emit socket event
      if (io) io.to(userId).emit('order:created', orderDoc);

      // attempt to send confirmation email (best-effort)
      let emailSent = false;
      try {
        // prefer fetching user email from DB if available
        const user = await UserModel.findById(userId).select('email name').lean().exec();
        const email = (user && user.email) || (orderDoc.shippingAddress && orderDoc.shippingAddress.email);
        if (email) {
          const client = process.env.CLIENT_URL || process.env.VITE_API_BASE || 'http://localhost:5173';
          const { html, text } = OrderConfirmationEmail(orderDoc, { name: (orderDoc.shippingAddress && orderDoc.shippingAddress.name) || '', email }, client.replace(/\/$/, ''));
          try {
            await sendEmailFun({ sendTo: email, subject: `Order confirmation ${orderDoc.orderNumber || ''}`, text, html });
            emailSent = true;
          } catch (e) {
            console.warn('Order confirmation email failed', e?.message || e);
          }
        }
      } catch (e) {
        console.warn('Order confirmation email lookup/send failed', e?.message || e);
      }

    // Try to increment product sales for each ordered item (best-effort)
    try {
      const itemsArr = Array.isArray(orderDoc.items) ? orderDoc.items : [];
      for (const it of itemsArr) {
        try {
          const qty = parseInt(it.qty || it.quantity || it.qtyOrdered || 1, 10) || 1;
          const pid = it.productId || it.id || it._id || it.product || null;
          if (!pid) continue;
          if (!mongoose.Types.ObjectId.isValid(pid)) continue;
          // Atomically increment sales and decrement stock
          await ProductModel.findByIdAndUpdate(pid, { $inc: { sales: qty, stock: -qty } }).exec();
          // Emit product changed so storefront/admin refreshes this product
          try {
            let updated = await ProductModel.findById(pid).lean().exec();
            if (updated && typeof updated.stock === 'number' && updated.stock < 0) {
              // clamp negative stock to zero
              await ProductModel.findByIdAndUpdate(pid, { $set: { stock: 0 } }).exec();
              updated = await ProductModel.findById(pid).lean().exec();
            }
            if (typeof io !== 'undefined' && io && typeof io.emit === 'function') {
              io.emit('products:changed', { product: updated });
            }
          } catch (e) {}
        } catch (e) {
          // ignore per-item failures
        }
      }
    } catch (e) {
      // ignore
    }
    // notify admin clients via socket.io that a new order was created
    try {
      if (io && typeof io.emit === 'function') {
        // emit a lightweight payload to admins
        io.emit('order:created', {
          _id: orderDoc._id,
          orderId: orderDoc.orderId,
          orderNumber: orderDoc.orderNumber,
          totalAmount: orderDoc.totalAmount,
          orderStatus: orderDoc.orderStatus,
          paymentMethod: orderDoc.paymentMethod || null,
          shippingAddress: orderDoc.shippingAddress,
          items: orderDoc.items,
          createdAt: orderDoc.createdAt
        });
      }
    } catch (e) {
      console.warn('Failed to emit socket event for order creation', e?.message || e);
    }
    // Update metrics cache and emit new metrics to admins (best-effort)
    try {
      invalidateMetricsCache();
      if (typeof computeMetricsRaw === 'function') {
        const metrics = await computeMetricsRaw();
        try { io.emit('metrics:updated', metrics); } catch (e) {}
      }
    } catch (e) {
      console.warn('Failed to recompute or emit metrics after order create', e?.message || e);
    }
  return res.status(201).json({ data: orderDoc, emailSent });
  } catch (err) {
    console.error('createOrderForUser error', err?.message || err);
    return res.status(500).json({ error: err?.message || 'Failed to create order' });
  }
}

// PATCH /api/orders/:id/cancel - allow authenticated user to cancel their order when eligible
export async function cancelOrderByUser(req, res) {
  try {
    const userId = req.userId;
    const id = req.params.id;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    if (!id) return res.status(400).json({ error: 'Missing order id' });

    const order = await OrderModel.findById(id);
    if (!order) return res.status(404).json({ error: 'Order not found' });
    if (String(order.userId) !== String(userId)) return res.status(403).json({ error: 'Forbidden' });

    const current = (order.orderStatus || '').toLowerCase();
    // Only allow cancel when order is pending or processing (not shipped/delivered/cancelled)
    if (!['pending', 'processing'].includes(current)) {
      return res.status(400).json({ error: 'Order cannot be cancelled at this stage' });
    }

    order.orderStatus = 'cancelled';
    await order.save();

      // Best-effort: decrement product sales and restore stock for each item on cancellation
    try {
      const itemsArr = Array.isArray(order.items) ? order.items : [];
      for (const it of itemsArr) {
        try {
          const qty = parseInt(it.qty || it.quantity || it.qtyOrdered || 1, 10) || 1;
          const pid = it.productId || it.id || it._id || it.product || null;
          if (!pid) continue;
          if (!mongoose.Types.ObjectId.isValid(pid)) continue;
            // restore stock and decrement sales
            await ProductModel.findByIdAndUpdate(pid, { $inc: { sales: -qty, stock: qty } }).exec();
            // Emit product changed so storefront/admin refreshes this product and clamp stock
            try {
              let updated = await ProductModel.findById(pid).lean().exec();
              if (updated && typeof updated.stock === 'number' && updated.stock < 0) {
                await ProductModel.findByIdAndUpdate(pid, { $set: { stock: 0 } }).exec();
                updated = await ProductModel.findById(pid).lean().exec();
              }
              if (typeof io !== 'undefined' && io && typeof io.emit === 'function') {
                io.emit('products:changed', { product: updated });
              }
            } catch (e) {}
        } catch (e) {
          // ignore per-item failures
        }
      }
    } catch (e) {
      // ignore
    }

    // emit real-time update to admin/user clients
    try { if (io && typeof io.emit === 'function') io.emit('order:updated', order); } catch (e) { console.warn('socket emit failed', e?.message || e); }

    // update metrics cache and emit new metrics (best-effort)
    try { invalidateMetricsCache(); if (typeof computeMetricsRaw === 'function') { const metrics = await computeMetricsRaw(); try { io.emit('metrics:updated', metrics); } catch (e) {} } } catch (e) { console.warn('Failed to recompute metrics after cancel', e?.message || e); }

    return res.json({ data: order });
  } catch (err) {
    console.error('cancelOrderByUser error', err?.message || err);
    return res.status(500).json({ error: err?.message || 'Failed to cancel order' });
  }
}

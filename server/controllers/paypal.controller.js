import paypal from '@paypal/checkout-server-sdk';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import ProductModel from '../models/product.model.js';
import mongoose from 'mongoose';
import OrderModel from '../models/order.model.js';
import generateOrderNumber from '../utils/generateOrderNumber.js';
import { io } from '../socket.js';
import { computeMetricsRaw } from './admin.metrics.controller.js';
import { invalidateMetricsCache } from '../utils/metricsCache.js';
import sendEmailFun from '../config/sendEmail.js';
import OrderConfirmationEmail from '../utils/orderConfirmationTemplate.js';
import UserModel from '../models/user.model.js';

// Try to load .env from several likely locations so the server works whether
// nodemon/node was started from the project root or the server subfolder.
const candidates = [];
try {
  const controllerDir = path.dirname(fileURLToPath(import.meta.url));
  candidates.push(path.resolve(controllerDir, '..', '.env'));
  candidates.push(path.resolve(controllerDir, '.env'));
} catch (e) {
  // ignore
}
candidates.push(path.resolve(process.cwd(), '.env'));
candidates.push(path.resolve(process.cwd(), 'server', '.env'));
candidates.push(path.resolve(process.cwd(), '..', 'server', '.env'));

let loadedEnvPath = null;
for (const p of candidates) {
  try {
    if (p && fs.existsSync(p)) {
      dotenv.config({ path: p });
      loadedEnvPath = p;
      break;
    }
  } catch (e) {
    // continue to next candidate
  }
}
if (!loadedEnvPath) {
  // final fallback: default dotenv (looks for .env in cwd)
  dotenv.config();
} else {
  console.debug('Loaded .env from', loadedEnvPath);
}

let client = null;
function getClient() {
  if (client) return client;
  // Support multiple env var naming conventions used in this repository
  // Priority: explicit PAYPAL_CLIENT_ID/PAYPAL_SECRET -> mode-specific TEST/LIVE -> generic TEST/LIVE
  const mode = (process.env.PAYPAL_MODE || 'sandbox').toLowerCase();
  let clientId = process.env.PAYPAL_CLIENT_ID || null;
  let clientSecret = process.env.PAYPAL_SECRET || null;

  // Debug: print which PayPal-related env vars are present (do NOT print values)
  try {
    console.debug('PayPal env presence:', {
      mode: (process.env.PAYPAL_MODE || 'undefined'),
      has_PAYPAL_CLIENT_ID: !!process.env.PAYPAL_CLIENT_ID,
      has_PAYPAL_SECRET: !!process.env.PAYPAL_SECRET,
      has_PAYPAL_CLIENT_ID_TEST: !!process.env.PAYPAL_CLIENT_ID_TEST,
      has_PAYPAL_SECRET_TEST: !!process.env.PAYPAL_SECRET_TEST,
      has_PAYPAL_CLIENT_ID_LIVE: !!process.env.PAYPAL_CLIENT_ID_LIVE,
      has_PAYPAL_SECRET_LIVE: !!process.env.PAYPAL_SECRET_LIVE,
    });
  } catch (e) {
    // ignore logging errors
  }

  if (!clientId || !clientSecret) {
    if (mode === 'live' || mode === 'production') {
      clientId = clientId || process.env.PAYPAL_CLIENT_ID_LIVE || process.env.PAYPAL_CLIENT_ID;
      clientSecret = clientSecret || process.env.PAYPAL_SECRET_LIVE || process.env.PAYPAL_SECRET;
    } else {
      clientId = clientId || process.env.PAYPAL_CLIENT_ID_TEST || process.env.PAYPAL_CLIENT_ID;
      clientSecret = clientSecret || process.env.PAYPAL_SECRET_TEST || process.env.PAYPAL_SECRET;
    }
  }

  if (!clientId || !clientSecret) {
    throw new Error('PayPal credentials are not configured in environment variables (checked PAYPAL_CLIENT_ID/SECRET and *_TEST/*_LIVE variants)');
  }

  // Choose environment by mode
  const environment = (mode === 'live' || mode === 'production')
    ? new paypal.core.LiveEnvironment(clientId, clientSecret)
    : new paypal.core.SandboxEnvironment(clientId, clientSecret);
  client = new paypal.core.PayPalHttpClient(environment);
  return client;
}

export async function createOrder(req, res) {
  try {
    const { total, currency = 'USD' } = req.body || {};
    // Log createOrder payload for debugging (shipping/tax may be included by client)
    try { console.log(`[paypal] createOrder payload - total:${total} shippingFee:${req.body?.shippingFee || 0} tax:${req.body?.tax || 0}`); } catch (e) {}
    if (!total) return res.status(400).json({ error: 'Missing total amount' });

    const request = new paypal.orders.OrdersCreateRequest();
    request.prefer('return=representation');
    request.requestBody({
      intent: 'CAPTURE',
      purchase_units: [
        {
          amount: {
            currency_code: currency,
            value: String(total.toFixed ? total.toFixed(2) : total),
          },
        },
      ],
    });

    const ppClient = getClient();
    const order = await ppClient.execute(request);
    return res.json({ id: order.result.id });
  } catch (err) {
    console.error('PayPal createOrder error', err && err.message ? err.message : err);
    return res.status(500).json({ error: err.message || 'Failed to create PayPal order' });
  }
}

export async function captureOrder(req, res) {
  try {
    const { orderID } = req.body || {};
    if (!orderID) return res.status(400).json({ error: 'Missing orderID' });
    // Log capture payload to confirm shippingFee and tax are present
    try { console.log(`[paypal] captureOrder payload - orderID:${orderID} shippingFee:${req.body?.shippingFee || 0} tax:${req.body?.tax || 0}`); } catch (e) {}

    const request = new paypal.orders.OrdersCaptureRequest(orderID);
    request.requestBody({});

    const ppClient = getClient();
    let capture;
    try {
      capture = await ppClient.execute(request);
    } catch (err) {
      // Provide richer logging for debugging capture failures
      console.error('PayPal capture failed for orderID=', orderID);
      try {
        console.error('PayPal error name:', err && err.name);
        console.error('PayPal error statusCode:', err && (err.statusCode || err.status));
        console.error('PayPal error message:', err && (err.message || err.toString && err.toString()));
        if (err && err.headers) console.error('PayPal error headers:', err.headers);
        if (err && err.response) {
          try { console.error('PayPal error response:', JSON.stringify(err.response)); } catch (e) { console.error('Could not stringify PayPal error.response', e); }
        }
      } catch (logErr) {
        console.error('Error while logging PayPal capture error', logErr);
      }
      // rethrow so outer handler returns 500 and the error is visible in logs
      throw err;
    }

    // Try to persist an order record for the user. This is best-effort and won't
    // cause the capture to be treated as failed if DB persistence fails.
    try {
      // Extract a numeric total if present on the capture result
      const pu = (capture && capture.result && capture.result.purchase_units && capture.result.purchase_units[0]) || null;
      const captureEntry = pu && pu.payments && pu.payments.captures && pu.payments.captures[0] ? pu.payments.captures[0] : null;
      const totalAmount = captureEntry && captureEntry.amount && captureEntry.amount.value ? Number(captureEntry.amount.value) : null;
      const paymentIdentifier = captureEntry && captureEntry.id ? captureEntry.id : (capture && capture.result && capture.result.id ? capture.result.id : null);

      const userId = req.userId || null; // if authentication middleware set it
      const orderNumber = (typeof generateOrderNumber === 'function') ? generateOrderNumber() : `GW-${Date.now()}`;

  const shippingAddress = req.body.shippingAddress || {};
  const items = Array.isArray(req.body.items) ? req.body.items : [];
  const shippingFee = Number(req.body.shippingFee || 0) || 0;
  const tax = Number(req.body.tax || 0) || 0;

      const orderDoc = new OrderModel({
        userId: userId,
        cartId: req.body.cartId || null,
        orderId: orderID,
        orderNumber,
        addressId: req.body.addressId || null,
        paymentId: null,
        totalAmount: totalAmount,
        shippingFee: shippingFee,
        tax: tax,
        refundedAmount: 0,
        orderStatus: 'processing',
        paymentMethod: 'paypal',
        items: items,
        shippingAddress: shippingAddress,
      });

      await orderDoc.save();
      // Try to increment product sales and decrement stock for each ordered item (best-effort)
      try {
        const itemsArr = Array.isArray(orderDoc.items) ? orderDoc.items : [];
        for (const it of itemsArr) {
          try {
            const qty = parseInt(it.qty || it.quantity || it.qtyOrdered || 1, 10) || 1;
            const pid = it.productId || it.id || it._id || it.product || null;
            if (!pid) continue;
            if (!mongoose.Types.ObjectId.isValid(pid)) continue;
            await ProductModel.findByIdAndUpdate(pid, { $inc: { sales: qty, stock: -qty } }).exec();
            // emit product change so storefront and admin can refresh; clamp negative stock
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
      // Notify admin clients via socket if available
      try {
        // lazy import of io is below; import at bottom
        if (typeof io !== 'undefined' && io && typeof io.emit === 'function') {
          io.emit('order:created', {
            _id: orderDoc._id,
            orderId: orderDoc.orderId,
            orderNumber: orderDoc.orderNumber,
            totalAmount: orderDoc.totalAmount,
            orderStatus: orderDoc.orderStatus,
            // include paymentMethod so admin clients can display it immediately
            paymentMethod: orderDoc.paymentMethod || 'paypal',
            shippingAddress: orderDoc.shippingAddress,
            items: orderDoc.items,
            createdAt: orderDoc.createdAt
          });
        }
      } catch (e) {
        console.warn('Failed to emit socket event for PayPal order creation', e?.message || e);
      }
      // Update metrics cache and emit updated metrics to admin clients (best-effort)
      try {
        invalidateMetricsCache();
        if (typeof computeMetricsRaw === 'function') {
          const metrics = await computeMetricsRaw();
          try { io.emit('metrics:updated', metrics); } catch (e) {}
        }
      } catch (e) {
        console.warn('Failed to recompute or emit metrics after PayPal order create', e?.message || e);
      }

      // Try to send confirmation email (best-effort)
      let emailSent = false;
      try {
        let email = null;
        if (userId) {
          try { const u = await UserModel.findById(userId).lean().exec(); email = u?.email || null; } catch (e) {}
        }
        if (!email && orderDoc && orderDoc.shippingAddress && orderDoc.shippingAddress.email) email = orderDoc.shippingAddress.email;
        if (email) {
          const client = process.env.CLIENT_URL || process.env.VITE_API_BASE || 'http://localhost:5173';
          const { html, text } = OrderConfirmationEmail(orderDoc, { name: (orderDoc.shippingAddress && orderDoc.shippingAddress.name) || '', email }, client.replace(/\/$/, ''));
          try { await sendEmailFun({ sendTo: email, subject: `Order confirmation ${orderDoc.orderNumber || ''}`, text, html }); emailSent = true; } catch (e) { console.warn('PayPal order confirmation email failed', e?.message || e); }
        }
      } catch (e) {
        console.warn('Unexpected error sending PayPal order confirmation email', e?.message || e);
      }

      // include the saved order id in the response for client-side use
      return res.json({ capture: capture.result, order: orderDoc, emailSent });
    } catch (saveErr) {
      console.error('Failed to persist order after capture', saveErr && saveErr.message ? saveErr.message : saveErr);
      // Don't fail the capture: return capture result but include a warning
      return res.json({ capture: capture.result, warning: 'Failed to persist order record' });
    }
  } catch (err) {
    console.error('PayPal captureOrder error', err && err.message ? err.message : err);
    return res.status(500).json({ error: err.message || 'Failed to capture PayPal order' });
  }
}

// NOTE: The create/persist logic is executed inside captureOrder above after capture. We
// return the capture result and also create an OrderModel record with available fields.

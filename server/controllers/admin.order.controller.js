import OrderModel from '../models/order.model.js';
import { io } from '../socket.js';
import { computeMetricsRaw } from './admin.metrics.controller.js';
import { invalidateMetricsCache } from '../utils/metricsCache.js';

// GET /api/admin/orders
// Supports query params: q (search by orderNumber/orderId), status, page, limit, sort
export async function listOrdersAdmin(req, res) {
  try {
    // only admins should reach here; auth middleware should set userRole
    const role = req.userRole || 'user';
    if (!['admin', 'Order Manager', 'Product Manager', 'Delivery Manager'].includes(role)) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    const { q = '', status = '', page = 1, limit = 20, sort = 'createdAt_desc' } = req.query || {};
      const { startDate = '', endDate = '' } = req.query || {};
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const size = Math.max(1, Math.min(200, parseInt(limit, 10) || 20));

    const filter = {};
    // Optional date range filtering (client may pass ISO date strings YYYY-MM-DD)
    if (startDate || endDate) {
      filter.createdAt = {};
      if (startDate) {
        const s = new Date(startDate);
        if (!isNaN(s)) filter.createdAt.$gte = s;
      }
      if (endDate) {
        // include the entire endDate day by setting time to 23:59:59.999
        const e = new Date(endDate);
        if (!isNaN(e)) { e.setHours(23,59,59,999); filter.createdAt.$lte = e; }
      }
      // if both start and end became invalid dates, remove createdAt filter
      if (Object.keys(filter.createdAt).length === 0) delete filter.createdAt;
    }
    if (q && String(q).trim().length) {
      const rx = new RegExp(String(q).trim(), 'i');
      filter.$or = [{ orderNumber: rx }, { orderId: rx }, { 'shippingAddress.name': rx }];
    }
    if (status) filter.orderStatus = status;

    let sortObj = { createdAt: -1 };
    if (sort === 'createdAt_asc') sortObj = { createdAt: 1 };
    if (sort === 'createdAt_desc') sortObj = { createdAt: -1 };

    const total = await OrderModel.countDocuments(filter);
    const orders = await OrderModel.find(filter)
      .sort(sortObj)
      .skip((pageNum - 1) * size)
      .limit(size)
      // populate user email so admin UI has a reliable fallback
      // .populate('userId', 'email')
      .lean();

    return res.json({ data: orders, total, page: pageNum, limit: size });
  } catch (err) {
    console.error('admin.listOrdersAdmin error', err?.message || err);
    return res.status(500).json({ error: err?.message || 'Failed to list orders' });
  }
}

// PATCH /api/admin/orders/:id - update partial fields such as orderStatus, trackingNumber
export async function updateOrderByAdmin(req, res) {
  try {
    const role = req.userRole || 'user';
    if (!['admin', 'Order Manager', 'Product Manager', 'Delivery Manager'].includes(role)) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    const id = req.params.id;
    if (!id) return res.status(400).json({ error: 'Missing order id' });

    const allowed = ['orderStatus', 'trackingNumber', 'trackingUrl', 'adminNotes', 'shippedAt', 'deliveredAt'];
    const patch = {};
    for (const k of allowed) if (req.body[k] !== undefined) patch[k] = req.body[k];

    if (patch.shippedAt && typeof patch.shippedAt === 'string') patch.shippedAt = new Date(patch.shippedAt);
    if (patch.deliveredAt && typeof patch.deliveredAt === 'string') patch.deliveredAt = new Date(patch.deliveredAt);

    // Find order by _id, orderId, or orderNumber to handle different id formats from frontend
    const order = await OrderModel.findOne({ $or: [{ _id: id }, { orderId: id }, { orderNumber: id }] });
    if (!order) return res.status(404).json({ error: 'Order not found' });

    // Apply updates
    Object.assign(order, patch);
    const updated = await order.save();
    if (!updated) return res.status(404).json({ error: 'Order not found' });

    // Notify clients about the update (broadcast + targeted emit to the order owner room)
    try {
      if (io && typeof io.emit === 'function') {
        const payload = {
          _id: updated._id,
          orderId: updated.orderId,
          orderNumber: updated.orderNumber,
          totalAmount: updated.totalAmount,
          orderStatus: updated.orderStatus,
          paymentMethod: updated.paymentMethod || null,
          trackingNumber: updated.trackingNumber || null,
          trackingUrl: updated.trackingUrl || null,
          shippedAt: updated.shippedAt || null,
          deliveredAt: updated.deliveredAt || null,
          adminNotes: updated.adminNotes || null,
          items: updated.items || [],
          shippingAddress: updated.shippingAddress || {},
          updatedAt: updated.updatedAt || new Date(),
          userId: updated.userId || null,
        };
        // global broadcast
        io.emit('order:updated', payload);
        // targeted emit to the owning user's room (if authenticated socket exists)
        try {

    // invalidate metrics cache and broadcast updated metrics to admin clients (best-effort)
    try {
      invalidateMetricsCache();
      if (typeof computeMetricsRaw === 'function') {
        const metrics = await computeMetricsRaw();
        try {
          io.emit('metrics:updated', metrics);
        } catch (e) {
          // swallow emit errors
        }
      }
    } catch (e) {
      // don't fail request if metrics recompute fails
      console.warn('Failed to recompute or emit metrics after order update', e?.message || e);
    }
          if (updated.userId) {
            const roomName = `user:${String(updated.userId)}`;
            // dev-only diagnostic: log how many sockets are currently in the user's room (helps debug missing realtime updates)
            try {
              const room = io.sockets.adapter.rooms.get(roomName);
              const count = room ? room.size : 0;
              console.log(`Debug: emitting order:updated to room=${roomName} clients=${count}`);
            } catch (e) {
              // adapter introspection may fail on some adapters; ignore errors
            }
            io.to(roomName).emit('order:updated', payload);
          }
        } catch (e) { /* ignore */ }
      }
    } catch (e) {
      console.warn('Failed to emit order:updated', e?.message || e);
    }

    return res.json({ data: updated });
  } catch (err) {
    console.error('admin.updateOrderByAdmin error', err?.message || err);
    return res.status(500).json({ error: err?.message || 'Failed to update order' });
  }
}

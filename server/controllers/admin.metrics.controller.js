import OrderModel from '../models/order.model.js';
import UserModel from '../models/user.model.js';
import { getCachedMetrics, setCachedMetrics, invalidateMetricsCache } from '../utils/metricsCache.js';

// GET /api/admin/metrics
export async function getAdminMetrics(req, res) {
  try {
    // Only allow admins / managers
    const role = req.userRole || 'user';
    if (!['admin', 'Order Manager', 'Product Manager', 'Delivery Manager', 'Finance Manager'].includes(role)) {
      return res.status(403).json({ error: 'Forbidden' });
    }

  const cached = getCachedMetrics();
  if (cached) return res.json({ data: cached, cached: true });

    // Compute subtotal across all orders = sum(items.price * items.qty)
    const subtotalAgg = await OrderModel.aggregate([
      { $unwind: { path: '$items', preserveNullAndEmptyArrays: true } },
      { $project: { itemTotal: { $multiply: [{ $ifNull: ['$items.price', 0] }, { $ifNull: ['$items.qty', 0] }] } } },
      { $group: { _id: null, subtotal: { $sum: '$itemTotal' } } }
    ]);
    const subtotal = (subtotalAgg && subtotalAgg[0] && subtotalAgg[0].subtotal) ? subtotalAgg[0].subtotal : 0;

    // Sum shipping fees
    const shippingAgg = await OrderModel.aggregate([
      { $group: { _id: null, shipping: { $sum: { $ifNull: ['$shippingFee', 0] } } } }
    ]);
    const shipping = (shippingAgg && shippingAgg[0] && shippingAgg[0].shipping) ? shippingAgg[0].shipping : 0;

    // Sum taxes
    const taxAgg = await OrderModel.aggregate([
      { $group: { _id: null, tax: { $sum: { $ifNull: ['$tax', 0] } } } }
    ]);
    const tax = (taxAgg && taxAgg[0] && taxAgg[0].tax) ? taxAgg[0].tax : 0;

    // Sum totalAmount (final order totals including discounts)
    const totalAmountAgg = await OrderModel.aggregate([
      { $group: { _id: null, totalAmount: { $sum: { $ifNull: ['$totalAmount', 0] } } } }
    ]);
    const totalAmount = (totalAmountAgg && totalAmountAgg[0] && totalAmountAgg[0].totalAmount) ? totalAmountAgg[0].totalAmount : 0;

    // Sum refunded amounts
    const refundedAgg = await OrderModel.aggregate([
      { $group: { _id: null, refunded: { $sum: { $ifNull: ['$refundedAmount', 0] } } } }
    ]);
    const refunded = (refundedAgg && refundedAgg[0] && refundedAgg[0].refunded) ? refundedAgg[0].refunded : 0;

    // Total orders
    const totalOrders = await OrderModel.countDocuments({});

    // Total customers (count users excluding admin role)
    const totalCustomers = await UserModel.countDocuments({ role: { $ne: 'admin' } });

    // Business rules: Total Sales = subtotal only (items price * qty)
    // Revenue = sum of order totals (including tax, shipping, minus discounts) - refunded
    const totalSales = subtotal;
    const revenue = totalAmount - refunded;

    const metrics = {
      totalSales: Number(totalSales) || 0,
      revenue: Number(revenue) || 0,
      totalOrders: Number(totalOrders) || 0,
      totalCustomers: Number(totalCustomers) || 0,
      // breakdown for debugging / transparency
      breakdown: {
        subtotal: Number(subtotal) || 0,
        shipping: Number(shipping) || 0,
        tax: Number(tax) || 0,
        refunded: Number(refunded) || 0,
      },
      generatedAt: new Date()
    };

    setCachedMetrics(metrics);
    return res.json({ data: metrics, cached: false });
  } catch (err) {
    console.error('admin.getAdminMetrics error', err?.message || err);
    return res.status(500).json({ error: err?.message || 'Failed to compute metrics' });
  }
}

// Compute metrics and return the plain object (no HTTP response). This is used by other server code
// to emit updates after order changes.
export async function computeMetricsRaw() {
  // Reuse the same aggregation logic as above but don't use req/res or role checks
  const subtotalAgg = await OrderModel.aggregate([
    { $unwind: { path: '$items', preserveNullAndEmptyArrays: true } },
    { $project: { itemTotal: { $multiply: [{ $ifNull: ['$items.price', 0] }, { $ifNull: ['$items.qty', 0] }] } } },
    { $group: { _id: null, subtotal: { $sum: '$itemTotal' } } }
  ]);
  const subtotal = (subtotalAgg && subtotalAgg[0] && subtotalAgg[0].subtotal) ? subtotalAgg[0].subtotal : 0;

  const shippingAgg = await OrderModel.aggregate([
    { $group: { _id: null, shipping: { $sum: { $ifNull: ['$shippingFee', 0] } } } }
  ]);
  const shipping = (shippingAgg && shippingAgg[0] && shippingAgg[0].shipping) ? shippingAgg[0].shipping : 0;

  const totalAmountAgg = await OrderModel.aggregate([
    { $group: { _id: null, totalAmount: { $sum: { $ifNull: ['$totalAmount', 0] } } } }
  ]);
  const totalAmount = (totalAmountAgg && totalAmountAgg[0] && totalAmountAgg[0].totalAmount) ? totalAmountAgg[0].totalAmount : 0;

  const refundedAgg = await OrderModel.aggregate([
    { $group: { _id: null, refunded: { $sum: { $ifNull: ['$refundedAmount', 0] } } } }
  ]);
  const refunded = (refundedAgg && refundedAgg[0] && refundedAgg[0].refunded) ? refundedAgg[0].refunded : 0;

  const totalOrders = await OrderModel.countDocuments({});
  const totalCustomers = await UserModel.countDocuments({ role: { $ne: 'admin' } });

  const totalSales = subtotal;
  const revenue = totalAmount - refunded;

  const metrics = {
    totalSales: Number(totalSales) || 0,
    revenue: Number(revenue) || 0,
    totalOrders: Number(totalOrders) || 0,
    totalCustomers: Number(totalCustomers) || 0,
    // include breakdown to help with emits/diagnostics
    breakdown: {
      subtotal: Number(subtotal) || 0,
      shipping: Number(shipping) || 0,
      tax: Number(tax) || 0,
      refunded: Number(refunded) || 0,
    },
    generatedAt: new Date()
  };

  // update cache
  setCachedMetrics(metrics);
  return metrics;
}

// GET /api/admin/metrics/timeseries?mode=Daily|Weekly|Monthly&date=YYYY-MM-DD
export async function getMetricsTimeseries(req, res) {
  try {
    const mode = String((req.query.mode || 'Daily')).toLowerCase();
    const dateStr = req.query.date || new Date().toISOString().slice(0, 10);
    const date = new Date(dateStr + 'T00:00:00Z');

    // helper to run aggregation and return bucketed sums
    if (mode === 'daily' || mode === 'Daily') {
      // hourly totals for the given date (0..23)
      const start = new Date(date);
      const end = new Date(date);
      end.setUTCDate(end.getUTCDate() + 1);

      // Aggregate per-order subtotal then group by hour to avoid double-counting when items are unwound
      const agg = await OrderModel.aggregate([
        { $match: { createdAt: { $gte: start, $lt: end } } },
        { $project: {
            hour: { $hour: { date: '$createdAt', timezone: 'UTC' } },
            orderSubtotal: { $sum: { $map: { input: { $ifNull: ['$items', []] }, as: 'it', in: { $multiply: [{ $ifNull: ['$$it.price', 0] }, { $ifNull: ['$$it.qty', 0] }] } } } },
            userId: '$userId'
        } },
        { $group: { _id: '$hour', sales: { $sum: '$orderSubtotal' }, customers: { $addToSet: { $cond: [{ $ifNull: ['$userId', false] }, '$userId', '$$REMOVE'] } }, orders: { $sum: 1 } } },
      ]);

      const labels = Array.from({ length: 24 }).map((_, i) => `${i}:00`);
      const salesMap = {};
      const custMap = {};
      const ordersMap = {};
      (agg || []).forEach((r) => { salesMap[Number(r._id)] = Number(r.sales || 0); custMap[Number(r._id)] = Array.isArray(r.customers) ? r.customers.length : 0; ordersMap[Number(r._id)] = Number(r.orders || 0); });
      const sales = labels.map((_, i) => salesMap[i] || 0);
      const customers = labels.map((_, i) => custMap[i] || 0);
      const orders = labels.map((_, i) => ordersMap[i] || 0);

      // overall totals for the period
      const totalSales = sales.reduce((s, v) => s + v, 0);
      const totalOrders = orders.reduce((s, v) => s + v, 0);
      // unique customers across period
      const uniqueCustomers = new Set();
      (agg || []).forEach(r => { (r.customers || []).forEach(u => { if (u) uniqueCustomers.add(String(u)); }); });

      return res.json({ data: { labels, sales, customers, orders, totals: { totalSales, totalOrders, totalCustomers: uniqueCustomers.size } } });
    }

    if (mode === 'weekly' || mode === 'Weekly') {
      // week containing date: start from Monday (ISO week)
      const d = new Date(date);
      const day = d.getUTCDay(); // 0=Sun,1=Mon
      const mondayOffset = day === 0 ? -6 : 1 - day; // shift so monday is start
      const start = new Date(d);
      start.setUTCDate(d.getUTCDate() + mondayOffset);
      start.setUTCHours(0,0,0,0);
      const end = new Date(start);
      end.setUTCDate(start.getUTCDate() + 7);

      const agg = await OrderModel.aggregate([
        { $match: { createdAt: { $gte: start, $lt: end } } },
        { $project: {
            day: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'UTC' } },
            orderSubtotal: { $sum: { $map: { input: { $ifNull: ['$items', []] }, as: 'it', in: { $multiply: [{ $ifNull: ['$$it.price', 0] }, { $ifNull: ['$$it.qty', 0] }] } } } },
            userId: '$userId'
        } },
        { $group: { _id: '$day', sales: { $sum: '$orderSubtotal' }, customers: { $addToSet: { $cond: [{ $ifNull: ['$userId', false] }, '$userId', '$$REMOVE'] } }, orders: { $sum: 1 } } },
      ]);

      const labels = [];
      const dates = [];
      for (let i = 0; i < 7; i++) {
        const cur = new Date(start);
        cur.setUTCDate(start.getUTCDate() + i);
        const y = cur.getUTCFullYear();
        const m = String(cur.getUTCMonth() + 1).padStart(2, '0');
        const dayNum = String(cur.getUTCDate()).padStart(2, '0');
        dates.push(`${y}-${m}-${dayNum}`);
        const weekday = cur.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' });
        labels.push(weekday);
      }

      const salesMap = {};
      const custMap = {};
      const ordersMap = {};
      (agg || []).forEach((r) => { salesMap[r._id] = Number(r.sales || 0); custMap[r._id] = Array.isArray(r.customers) ? r.customers.length : 0; ordersMap[r._id] = Number(r.orders || 0); });
      const sales = dates.map(d => salesMap[d] || 0);
      const customers = dates.map(d => custMap[d] || 0);
      const orders = dates.map(d => ordersMap[d] || 0);

      const totalSales = sales.reduce((s, v) => s + v, 0);
      const totalOrders = orders.reduce((s, v) => s + v, 0);
      const uniqueCustomers = new Set();
      (agg || []).forEach(r => { (r.customers || []).forEach(u => { if (u) uniqueCustomers.add(String(u)); }); });

      return res.json({ data: { labels, sales, customers, orders, totals: { totalSales, totalOrders, totalCustomers: uniqueCustomers.size } } });
    }

    // monthly: show per-day totals for the month containing date
    const year = date.getUTCFullYear();
    const month = date.getUTCMonth();
    const monthStart = new Date(Date.UTC(year, month, 1));
    const monthEnd = new Date(Date.UTC(year, month + 1, 1));
    const daysInMonth = Math.floor((monthEnd - monthStart) / (24*3600*1000));

    const agg = await OrderModel.aggregate([
      { $match: { createdAt: { $gte: monthStart, $lt: monthEnd } } },
      { $project: {
          day: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'UTC' } },
          orderSubtotal: { $sum: { $map: { input: { $ifNull: ['$items', []] }, as: 'it', in: { $multiply: [{ $ifNull: ['$$it.price', 0] }, { $ifNull: ['$$it.qty', 0] }] } } } },
          userId: '$userId'
      } },
      { $group: { _id: '$day', sales: { $sum: '$orderSubtotal' }, customers: { $addToSet: { $cond: [ { $ifNull: ['$userId', false] }, '$userId', '$$REMOVE' ] } }, orders: { $sum: 1 } } },
    ]);

    const labels = [];
    const dates = [];
    for (let i = 0; i < daysInMonth; i++) {
      const cur = new Date(monthStart);
      cur.setUTCDate(monthStart.getUTCDate() + i);
      labels.push(String(i + 1));
      const y = cur.getUTCFullYear();
      const m = String(cur.getUTCMonth() + 1).padStart(2, '0');
      const dayNum = String(cur.getUTCDate()).padStart(2, '0');
      dates.push(`${y}-${m}-${dayNum}`);
    }
    const salesMap = {};
    const custMap = {};
    const ordersMap = {};
    (agg || []).forEach((r) => { salesMap[r._id] = Number(r.sales || 0); custMap[r._id] = Array.isArray(r.customers) ? r.customers.length : 0; ordersMap[r._id] = Number(r.orders || 0); });
    const sales = dates.map(d => salesMap[d] || 0);
    const customers = dates.map(d => custMap[d] || 0);
    const orders = dates.map(d => ordersMap[d] || 0);

    const totalSales = sales.reduce((s, v) => s + v, 0);
    const totalOrders = orders.reduce((s, v) => s + v, 0);
    const uniqueCustomers = new Set();
    (agg || []).forEach(r => { (r.customers || []).forEach(u => { if (u) uniqueCustomers.add(String(u)); }); });

    return res.json({ data: { labels, sales, customers, orders, totals: { totalSales, totalOrders, totalCustomers: uniqueCustomers.size } } });
  } catch (err) {
    console.error('admin.getMetricsTimeseries error', err?.message || err);
    return res.status(500).json({ error: err?.message || 'Failed to compute timeseries' });
  }
}

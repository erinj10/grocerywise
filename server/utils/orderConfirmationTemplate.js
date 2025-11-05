const OrderConfirmationEmail = (order = {}, user = {}, clientUrl = '') => {
  const orderNumber = order.orderNumber || order.orderId || (order._id ? String(order._id).slice(-8) : '');
  const total = order.totalAmount != null ? order.totalAmount : '';
  const subtotal = order.subtotalAmount != null ? order.subtotalAmount : (total * 0.92 || 0); // Estimate if not provided
  const tax = order.taxAmount != null ? order.taxAmount : (total * 0.08 || 0);
  const shipping = order.shippingAmount != null ? order.shippingAmount : 0;
  const items = Array.isArray(order.items) ? order.items : [];
  const itemsHtml = items.map(it => `
    <tr>
      <td style="padding:12px 16px;border-bottom:1px solid #f1f5f9">
        <div style="display:flex;align-items:center;gap:12px">
          <div style="width:48px;height:48px;background:#f8fafc;border-radius:6px;display:flex;align-items:center;justify-content:center;border:1px solid #e2e8f0">
            <span style="font-size:12px;color:#64748b;font-weight:600">${String(it.name || '').charAt(0).toUpperCase()}</span>
          </div>
          <div>
            <div style="font-weight:600;color:#1e293b;margin-bottom:2px">${it.name || ''}</div>
            <div style="font-size:12px;color:#64748b">₱${(it.price || 0).toFixed ? (it.price || 0).toFixed(2) : (it.price || 0)} each</div>
          </div>
        </div>
      </td>
      <td style="padding:12px 16px;border-bottom:1px solid #f1f5f9;text-align:center;color:#64748b">${it.qty || it.quantity || 1}</td>
      <td style="padding:12px 16px;border-bottom:1px solid #f1f5f9;text-align:right;font-weight:600;color:#1e293b">₱${((it.price || 0) * (it.qty || it.quantity || 1)).toFixed(2)}</td>
    </tr>
  `).join('');

  const html = `
  <!DOCTYPE html>
  <html lang="en">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Order Confirmation - ${orderNumber}</title>
  </head>
  <body style="margin:0;padding:0;background:#f8fafc;font-family:'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
    <div style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;margin-top:20px;margin-bottom:20px;box-shadow:0 20px 40px rgba(0,0,0,0.08)">
      <!-- Header -->
      <div style="background:linear-gradient(135deg, #667eea 0%, #764ba2 100%);padding:40px 30px;text-align:center;color:white">
        <div style="width:64px;height:64px;background:white;border-radius:50%;margin:0 auto 20px;display:flex;align-items:center;justify-content:center">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" stroke="#667eea" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </div>
        <h1 style="margin:0 0 8px;font-size:28px;font-weight:700">Order Confirmed!</h1>
        <p style="margin:0;font-size:16px;opacity:0.9">Thank you for shopping with us</p>
      </div>

      <!-- Order Details -->
      <div style="padding:30px">
        <div style="background:#f8fafc;border-radius:12px;padding:20px;margin-bottom:24px">
          <h2 style="margin:0 0 16px;color:#1e293b;font-size:18px;font-weight:600">Order Details</h2>
          <div style="display:flex;justify-content:space-between;margin-bottom:8px">
            <span style="color:#64748b">Order Number:</span>
            <span style="font-weight:600;color:#1e293b">${orderNumber}</span>
          </div>
          <div style="display:flex;justify-content:space-between;margin-bottom:8px">
            <span style="color:#64748b">Order Date:</span>
            <span style="font-weight:600;color:#1e293b">${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</span>
          </div>
          <div style="display:flex;justify-content:space-between">
            <span style="color:#64748b">Customer:</span>
            <span style="font-weight:600;color:#1e293b">${user.name || user.firstName || user.email || 'Valued Customer'}</span>
          </div>
        </div>

        <!-- Items Table -->
        <div style="background:white;border:1px solid #f1f5f9;border-radius:12px;overflow:hidden;margin-bottom:24px">
          <div style="background:#f8fafc;padding:16px 20px;border-bottom:1px solid #f1f5f9">
            <h3 style="margin:0;color:#1e293b;font-size:16px;font-weight:600">Order Items</h3>
          </div>
          <table style="width:100%;border-collapse:collapse">
            <tbody>
              ${itemsHtml}
            </tbody>
          </table>
        </div>

        <!-- Order Summary -->
        <div style="background:#f8fafc;border-radius:12px;padding:20px">
          <h3 style="margin:0 0 16px;color:#1e293b;font-size:16px;font-weight:600">Order Summary</h3>
          <div style="display:flex;justify-content:space-between;margin-bottom:8px">
            <span style="color:#64748b">Subtotal:</span>
            <span style="color:#1e293b">₱${subtotal.toFixed ? subtotal.toFixed(2) : subtotal}</span>
          </div>
          ${shipping > 0 ? `<div style="display:flex;justify-content:space-between;margin-bottom:8px">
            <span style="color:#64748b">Shipping:</span>
            <span style="color:#1e293b">₱${shipping.toFixed ? shipping.toFixed(2) : shipping}</span>
          </div>` : ''}
          ${tax > 0 ? `<div style="display:flex;justify-content:space-between;margin-bottom:12px">
            <span style="color:#64748b">Tax:</span>
            <span style="color:#1e293b">₱${tax.toFixed ? tax.toFixed(2) : tax}</span>
          </div>` : ''}
          <div style="border-top:1px solid #e2e8f0;margin:12px 0"></div>
          <div style="display:flex;justify-content:space-between">
            <span style="font-weight:600;color:#1e293b">Total:</span>
            <span style="font-weight:700;color:#059669;font-size:18px">₱${total.toFixed ? total.toFixed(2) : total}</span>
          </div>
        </div>
      </div>

      <!-- Footer -->
      <div style="background:#f8fafc;padding:30px;text-align:center;border-top:1px solid #f1f5f9">
        <p style="margin:0 0 16px;color:#64748b;font-size:14px">
          You can track your order status and view details in your account dashboard.
        </p>
        <div style="margin-bottom:20px">
          <a href="${clientUrl ? (clientUrl.replace(/\/$/, '') + '/order/' + (order._id || '')) : ''}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background:linear-gradient(135deg, #667eea 0%, #764ba2 100%);color:white;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600;font-size:14px">View Order Details</a>
        </div>
        <p style="margin:0;color:#94a3b8;font-size:12px">
          If you have any questions, please don't hesitate to contact our support team.
        </p>
        <p style="margin:8px 0 0;color:#94a3b8;font-size:12px">
          This is an automated message. Please do not reply directly to this email.
        </p>
      </div>
    </div>
  </body>
  </html>
  `;

  const text = `Order Confirmation - ${orderNumber}

Hi ${user.name || user.firstName || user.email || 'Valued Customer'},

Thank you for your order! Here are the details:

Order Number: ${orderNumber}
Order Date: ${new Date().toLocaleDateString()}

Items:
${items.map(it => `- ${it.name || ''} (${it.qty || it.quantity || 1}x) - ₱${((it.price || 0) * (it.qty || it.quantity || 1)).toFixed(2)}`).join('\n')}

Order Summary:
Subtotal: ₱${subtotal.toFixed ? subtotal.toFixed(2) : subtotal}
${shipping > 0 ? `Shipping: ₱${shipping.toFixed ? shipping.toFixed(2) : shipping}\n` : ''}${tax > 0 ? `Tax: ₱${tax.toFixed ? tax.toFixed(2) : tax}\n` : ''}Total: ₱${total.toFixed ? total.toFixed(2) : total}

You can view your order details and track its status in your account.

Best regards,
Your Grocery Team`;

  return { html, text };
};

export default OrderConfirmationEmail;

import mongoose from "mongoose";

const orderSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.ObjectId,
        ref: "user",
        required: false
    },
    cartId: {
        type: mongoose.Schema.ObjectId,
        ref: "cart",
        required: false
    },
    orderId: {
        type: String,
        required: true,
        unique: true
    },
    addressId: {
        type: String,
        required: false
    },
    paymentId: {
        type: mongoose.Schema.ObjectId,
        ref: "payment",
        required: false
    },
    totalAmount: {
        type: Number,
        required: false
    },
    // Shipping fee persisted separately so metrics can include/exclude it explicitly
    shippingFee: {
        type: Number,
        required: false,
        default: 0,
    },
    // Tax amount applied to this order (VAT / sales tax). Persist separately for metrics.
    tax: {
        type: Number,
        required: false,
        default: 0,
    },
    // Refunds applied to this order (sum of refunded amounts). Use 0 when none.
    refundedAmount: {
        type: Number,
        required: false,
        default: 0,
    },
    paymentMethod: {
        type: String,
        enum: ['paypal', 'cod', 'card', 'other'],
        default: 'cod'
    },
    // Snapshot of purchased items so purchase history stays consistent
    items: [{
        productId: { type: String },
        name: { type: String },
        qty: { type: Number, default: 1 },
        price: { type: Number, default: 0 },
        image: { type: String, default: '' }
    }],
    // Human-friendly order number for display (e.g., GW-20251102-1234)
    orderNumber: {
        type: String,
        required: false,
        unique: false,
    },
    // Shipping snapshot to preserve address at time of order
    shippingAddress: {
        // Keep a rich snapshot so we can show the original shipping details later
        name: { type: String, default: '' },
        phone: { type: String, default: '' },
        street1: { type: String, default: '' },
        street2: { type: String, default: '' },
        city: { type: String, default: '' },
        district: { type: String, default: '' },
        postal: { type: String, default: '' },
        region: { type: String, default: '' },
        country: { type: String, default: '' },
        instructions: { type: String, default: '' },
        full: { type: String, default: '' }
    },
    // Shipping / fulfillment metadata set by admin
    trackingNumber: { type: String, default: null },
    trackingUrl: { type: String, default: null },
    shippedAt: { type: Date, default: null },
    deliveredAt: { type: Date, default: null },
    adminNotes: { type: String, default: '' },
    orderStatus: {
        type: String,
        enum: ["pending", "processing", "shipped", "delivered", "cancelled"],
        default: 'pending'
    }
}, { timestamps: true });

const OrderModel = mongoose.model('order', orderSchema);

export default OrderModel;
import mongoose from "mongoose";

const productSchema = mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true,
    },
    description: {
        type: String,
        trim: true,
    },
    // Category name (human readable) — keep as string to accept names or ids
    catName: {
        type: String,
        trim: true,
    },
    // Category id (reference) — optional to allow creation by name
    catId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Category",
    },
    // Sub-category id (reference) — optional
    subCatId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Category",
    },
    // Sub-category name (human readable)
    subCat: {
        type: String,
        default: ''
    },
    images: [
        {
            type: String,
        },
    ],
    // Shipping & returns text (admin-editable)
    shipping: {
        type: String,
        default: ''
    },
    // Short shipping badge text to display on storefront (e.g., "Free shipping")
    shippingBadgeText: {
        type: String,
        default: ''
    },
    // Optional short returns text to show as a badge on storefront
    returns: {
        type: String,
        default: ''
    },
    // Optional dispatch text to show as a badge on storefront
    dispatch: {
        type: String,
        default: ''
    },
    // Whether this product uses secure checkout (storefront badge)
    secureCheckout: {
        type: Boolean,
        default: true
    },
    // Controls for whether to show summary badges on the storefront product page
    showShippingBadge: {
        type: Boolean,
        default: true
    },
    showReturnsBadge: {
        type: Boolean,
        default: true
    },
    showDispatchBadge: {
        type: Boolean,
        default: true
    },
    showSecureCheckoutBadge: {
        type: Boolean,
        default: true
    },
    // Reviews stored server-side for global moderation and export/import
    reviews: [
        {
            name: { type: String, default: 'Anonymous' },
            avatar: { type: String, default: '' },
            rating: { type: Number, default: 0 },
            comment: { type: String, default: '' },
            date: { type: Date, default: Date.now },
            helpful: { type: Number, default: 0 },
            media: [ { type: Object } ],
            approved: { type: Boolean, default: true },
        }
    ],
    // Reports for content moderation (e.g., reporting inappropriate reviews)
    reports: [
        {
            userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
            reason: { type: String, default: '' },
            details: { type: String, default: '' },
            date: { type: Date, default: Date.now },
            target: {
                type: { type: String, enum: ['product', 'review'], default: 'product' },
                id: { type: String, default: '' }, // review ID if targeting a review
                reviewer: { type: String, default: '' }, // reviewer name for context
                snippet: { type: String, default: '' }, // snippet of reported content
            },
        }
    ],
    price: {
        type: Number,
        required: true,
        min: 0,
    },
    oldPrice: {
        type: Number,
        default: 0,
        min: 0,
    },
    discount: {
        type: Number,
        default: 0,
        min: 0,
    },
    stock: {
        type: Number,
        required: true,
        min: 0,
    },
    quantity: {
        type: Number,
        default: 0,
        min: 0,
    },
    status: {
        type: String,
        enum: ["active", "inactive"],
        default: "active",
    },
    rating: {
        type: Number,
        default: 0,
    },
    // Number of times this product has been sold
    sales: {
        type: Number,
        default: 0,
    },
    // Redundant count of reviews to avoid computing length on heavy reads
    ratingCount: {
        type: Number,
        default: 0,
    },
    isFeatured : {
        type : Boolean,
        default : false
    },
    dateCreated: {
        type: Date,
        default: Date.now,
    },
    dateUpdated: {
        type: Date,
        default: Date.now,
    },
    isDeleted: {
        type: Boolean,
        default: false,
    },
    deletedAt: {
        type: Date,
        default: null,
    },
    deletedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null,
    },
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
    },
    updatedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
    },
    sku : {
        type : String,
        required : true,
        unique : true,
        trim : true,
    },
    barcode : {
        type : String,
        required : true,
        unique : true,
        trim : true,
    },

},{ timestamps: true });

const ProductModel = mongoose.model("Product", productSchema);

export default ProductModel;

import mongoose from "mongoose";

const cartProductSchema = mongoose.Schema({
    productId: {
        type: mongoose.Schema.ObjectId,
        ref: "Product",
        required: true
    },
    quantity: {
        type: Number,
        required: true,
        default: 1
    },
    price: {
        type: Number,
        required: true,
        default: 0
    },
    cartId: {
        type: mongoose.Schema.ObjectId,
        ref: "cart",
        required: true
    },
    userId: {
        type: mongoose.Schema.ObjectId,
        ref: "user",
        required: true
    }
}, { timestamps: true });

const CartProductModel = mongoose.model('cartProduct', cartProductSchema);

export default CartProductModel;
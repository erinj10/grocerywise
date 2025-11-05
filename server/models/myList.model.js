import mongoose from "mongoose";

const myListSchema = mongoose.Schema({
    productId: {
        type: String,
        required: true
    },
    userId: {
        type: String,
        required: true
    },
    productTitle: {
        type: String,
        required: true
    },
    image: {
        type: String,
        required: true
    },
    price: {
        type: Number,
        required: true
    },
    oldPrice: {
        type: Number,
        required: true
    },
    discount: {
        type: Number,
        required: true
    },
    description: {
        type: String,
        required: true
    },
    quantity: {
        type: Number,
        required: true,
        default: 1
    },
    rating: {
        type: Number,
        required: true,
        default: 0
    }

}, { timestamps: true });
 

const MyListModel = mongoose.model('MyList', myListSchema);

export default MyListModel;
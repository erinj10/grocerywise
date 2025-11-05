import mongoose from 'mongoose';

const addressSchema = mongoose.Schema({
    address_line : {
        type: String,
        default: ""
    },
    city: {
        type: String,
        default: ""
    },
    state: {
        type: String,
        default: ""
    },
    postal_code: {
        type: String,
        default: ""
    },
    country: {
        type: String,
        default: ""
    },
    phone: {
        type: Number,
        default: null
    },
    status : {
        type: String,
        default: true
    },
    userId: {
        type: mongoose.Schema.ObjectId,
        default: ""
    }
}, { timestamps: true });

const AddressModel = mongoose.model('address', addressSchema);

export default AddressModel;
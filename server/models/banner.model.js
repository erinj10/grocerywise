import mongoose from 'mongoose';

const bannerSchema = new mongoose.Schema({
    title: { type: String, required: true, trim: true },
    subtitle: { type: String },
    image: { type: String },
    ctaText: { type: String },
    ctaTo: { type: String },
    order: { type: Number, default: 0 },
    status: { type: String, enum: ['active', 'inactive'], default: 'active' },
}, { timestamps: true });

const BannerModel = mongoose.model('Banner', bannerSchema);

export default BannerModel;

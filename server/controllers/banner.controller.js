import BannerModel from '../models/banner.model.js';
import mongoose from 'mongoose';
import { v2 as cloudinary } from 'cloudinary';
import fs from 'fs';
import { io } from '../socket.js';

cloudinary.config({
    cloud_name: process.env.cloudinary_Config_Cloud_Name,
    api_key: process.env.cloudinary_Config_api_key,
    api_secret: process.env.cloudinary_Config_api_secret,
    secure: true,
});

const extractPublicId = (imgUrl) => {
    try {
        const url = new URL(imgUrl);
        let pathname = url.pathname || imgUrl;
        pathname = pathname.replace(/^\/+/, '');
        pathname = pathname.replace(/\/v\d+\//, '/');
        let publicId = pathname.replace(/\.[^/.]+$/, '');
        publicId = publicId.replace(/^image\/upload\//, '');
        return publicId;
    } catch (e) {
        const parts = imgUrl.split('/');
        const last = parts[parts.length - 1] || '';
        return last.split('.').slice(0, -1).join('.') || last.split('.')[0];
    }
};

export async function getBanners(request, response) {
    try {
        const onlyActive = String(request.query.active || '').toLowerCase() === '1' || request.query.active === 'true';
        const q = onlyActive ? { status: 'active' } : {};
        const banners = await BannerModel.find(q).sort({ order: 1, createdAt: 1 });
        return response.status(200).json({ success: true, banners });
    } catch (error) {
        return response.status(500).json({ message: error.message || error, success: false });
    }
}

export async function createBanner(request, response) {
    try {
        const files = request.files || [];
        let imageUrl = request.body.image || request.body.imageUrl || '';

        if (files.length > 0) {
            const options = { use_filename: true, unique_filename: false, overwrite: false };
            const file = files[0];
            try {
                const result = await cloudinary.uploader.upload(file.path, options);
                if (result && result.secure_url) imageUrl = result.secure_url;
            } catch (e) {
                console.error('Cloudinary upload error', e && e.message ? e.message : e);
            } finally {
                try { if (file.path && fs.existsSync(file.path)) fs.unlinkSync(file.path); } catch (e) {}
            }
        }

        const body = request.body ?? {};
        const banner = new BannerModel({
            title: body.title || 'Untitled',
            subtitle: body.subtitle || '',
            image: imageUrl || '',
            ctaText: body.ctaText || '',
            ctaTo: body.ctaTo || '',
            order: Number(body.order || 0),
            status: body.status || 'active',
        });

        await banner.save();

        try { if (io) io.emit('banners:changed', { action: 'created', banner }); } catch (e) { console.error('socket emit banners:changed', e); }

        return response.status(200).json({ success: true, banner });
    } catch (error) {
        console.error('createBanner error', error && error.message ? error.message : error);
        return response.status(500).json({ message: error.message || error, success: false });
    }
}

export async function updateBanner(request, response) {
    try {
        const { id } = request.params;
        if (!id || !mongoose.Types.ObjectId.isValid(id)) return response.status(400).json({ message: 'Invalid id', success: false });

        const existing = await BannerModel.findById(id);
        if (!existing) return response.status(404).json({ message: 'Banner not found', success: false });

        const files = request.files || [];
        let imageUrl = request.body.image || request.body.imageUrl || existing.image || '';

        if (files.length > 0) {
            const options = { use_filename: true, unique_filename: false, overwrite: false };
            const file = files[0];
            try {
                const result = await cloudinary.uploader.upload(file.path, options);
                if (result && result.secure_url) imageUrl = result.secure_url;
            } catch (e) {
                console.error('Cloudinary upload error', e && e.message ? e.message : e);
            } finally {
                try { if (file.path && fs.existsSync(file.path)) fs.unlinkSync(file.path); } catch (e) {}
            }

            // attempt to remove previous cloudinary image
            try {
                if (existing.image && existing.image.includes('res.cloudinary.com')) {
                    const pid = extractPublicId(existing.image);
                    if (pid) await cloudinary.uploader.destroy(pid);
                }
            } catch (e) { console.warn('failed to delete previous banner image', e && e.message ? e.message : e); }
        }

        const body = request.body ?? {};
        const update = {
            title: body.title ?? existing.title,
            subtitle: body.subtitle ?? existing.subtitle,
            image: imageUrl ?? existing.image,
            ctaText: body.ctaText ?? existing.ctaText,
            ctaTo: body.ctaTo ?? existing.ctaTo,
            order: (typeof body.order !== 'undefined') ? Number(body.order) : existing.order,
            status: body.status ?? existing.status,
        };

        const banner = await BannerModel.findByIdAndUpdate(id, update, { new: true });

        try { if (io) io.emit('banners:changed', { action: 'updated', banner }); } catch (e) { console.error('socket emit banners:changed', e); }

        return response.status(200).json({ success: true, banner });
    } catch (error) {
        console.error('updateBanner error', error && error.message ? error.message : error);
        return response.status(500).json({ message: error.message || error, success: false });
    }
}

export async function deleteBanner(request, response) {
    try {
        const { id } = request.params;
        if (!id || !mongoose.Types.ObjectId.isValid(id)) return response.status(400).json({ message: 'Invalid id', success: false });

        const existing = await BannerModel.findById(id);
        if (!existing) return response.status(404).json({ message: 'Banner not found', success: false });

        // delete cloudinary image if applicable
        try {
            if (existing.image && existing.image.includes('res.cloudinary.com')) {
                const pid = extractPublicId(existing.image);
                if (pid) await cloudinary.uploader.destroy(pid);
            }
        } catch (e) { console.warn('failed to delete banner image', e && e.message ? e.message : e); }

        await BannerModel.deleteOne({ _id: existing._id });

        try { if (io) io.emit('banners:changed', { action: 'deleted', id: existing._id }); } catch (e) { console.error('socket emit banners:changed', e); }

        return response.status(200).json({ success: true, message: 'Banner deleted' });
    } catch (error) {
        console.error('deleteBanner error', error && error.message ? error.message : error);
        return response.status(500).json({ message: error.message || error, success: false });
    }
}

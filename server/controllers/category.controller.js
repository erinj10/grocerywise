import CategoryModel from "../models/category.model.js";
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

let imagesArr = [];
export async function createCategory(request, response) {
    try {
        imagesArr = [];

        const files = request.files || [];

        const options = {
            use_filename: true,
            unique_filename: false,
            overwrite: false,
        };

        for (let i = 0; i < files.length; i++) {
            const file = files[i];
            const result = await cloudinary.uploader.upload(file.path, options);
            if (result && result.secure_url) {
                imagesArr.push(result.secure_url);
            }

            // remove temp upload file if present
            try {
                if (file.path && fs.existsSync(file.path)) {
                    fs.unlinkSync(file.path);
                }
            } catch (e) {
                // ignore unlink errors
            }
        }

        // sanitize parentId: convert empty string or missing values to null
        let parentId = request.body.parentId;
        if (!parentId || String(parentId).trim() === '') {
            parentId = null;
        }

        let category = new CategoryModel({
            name: request.body.name,
            images: imagesArr,
            color: request.body.color,
            parentCatName: request.body.parentCatName,
            parentId: parentId,
        });

        category = await category.save();
        imagesArr = [];

        // emit socket event for clients to refresh categories
        try {
            if (io) io.emit('categories:changed', { action: 'created', category });
        } catch (e) {
            console.error('Socket emit error (createCategory)', e && e.message ? e.message : e);
        }

        return response.status(200).json({ category });
    } catch (error) {
        return response.status(500).json({ message: error.message || error, error: true, success: false });
    }
}

export async function uploadImages(request, response) {
    try {
        imagesArr = [];
        const files = request.files || [];

        if (files.length === 0) {
            return response.status(400).json({ message: 'No images provided', error: true, success: false });
        }

        const options = {
            use_filename: true,
            unique_filename: false,
            overwrite: false,
        };

        for (let i = 0; i < files.length; i++) {
            const file = files[i];
            const result = await cloudinary.uploader.upload(file.path, options);
            if (result && result.secure_url) {
                imagesArr.push(result.secure_url);
            }

            // cleanup temp file
            try {
                if (file.path && fs.existsSync(file.path)) fs.unlinkSync(file.path);
            } catch (e) {
                // ignore
            }
        }

        return response.status(200).json({ images: imagesArr });
    } catch (error) {
        return response.status(500).json({ message: error.message || error, error: true, success: false });
    }
}

export async function getCategories(request, response) {
    try {
        const categories = await CategoryModel.find({});
        const categoryMap = {};
        categories.forEach(cat => {
            categoryMap[cat._id] = {...cat._doc, children: [] };
        });

        const rootCategories = [];

        categories.forEach(cat => {
            if (cat.parentId) {
                categoryMap[cat.parentId]?.children.push(categoryMap[cat._id]);
            } else {
                rootCategories.push(categoryMap[cat._id]);
            }
        });

        return response.status(200).json({ 
            error: false, 
            success: true, 
            data: rootCategories
         });

    } catch (error) {
        return response.status(500).json({ 
            message: error.message || error, 
            error: true, 
            success: false 
        });

    }
}

export async function getCategoriesCount(request, response) {
    try {
        // Use aggregation to avoid casting issues when parentId is an empty string in existing documents
        const pipeline = [
            {
                $match: {
                    $expr: {
                        $or: [
                            { $eq: ["$parentId", null] },
                            { $eq: ["$parentId", ""] }
                        ]
                    }
                }
            },
            { $count: 'categoryCount' }
        ];

        const agg = await CategoryModel.aggregate(pipeline);
        const categoryCount = (agg[0] && agg[0].categoryCount) ? agg[0].categoryCount : 0;
        return response.status(200).json({ success: true, error: false, categoryCount });

    } catch (error) {
        return response.status(500).json({
            message: error.message || error,
            error: true,
            success: false
        });
    }
}

export async function getSubCategoriesCount(request, response) {
    try {
        // Use aggregation to count documents where parentId exists and is not null/empty
        const pipeline = [
            {
                $match: {
                    $expr: {
                        $and: [
                            { $ne: ["$parentId", null] },
                            { $ne: ["$parentId", ""] }
                        ]
                    }
                }
            },
            { $count: 'subCategoryCount' }
        ];

        const agg = await CategoryModel.aggregate(pipeline);
        const subCategoryCount = (agg[0] && agg[0].subCategoryCount) ? agg[0].subCategoryCount : 0;
        return response.status(200).json({ success: true, error: false, subCategoryCount });
    } catch (error) {
        return response.status(500).json({
            message: error.message || error,
            error: true,
            success: false
        });
    }
}

export async function getCategory(request, response) {
    try {
        const category = await CategoryModel.findById(request.params.id);

        if (!category) {
            response.status(500).json({
                message: "Category not found",
                error: true,
                success: false
            })
        }
        return response.status(200).json({
            error: false,
            success: true,
            category: category
        })
    } catch (error) {
        return response.status(500).json({
            message: error.message || error,
            error: true,
            success: false
        });
    }
}

export async function removeImageFromCloudinary(request, response) {
    const imgUrl = request.query.img;
    const urlArr = imgUrl.split("/");

    const image = urlArr[urlArr.length -1];

    const imageName = image.split(".")[0];

    if(imageName){
    const res = await cloudinary.uploader.destroy(imageName, (error, result) => {
       
    }
    );
    if (res) {
        response.status(200).send(res);
    }
}
}

export async function deleteCategory(request, response) {
    try {
        const { id } = request.params;

        if (!id || !mongoose.Types.ObjectId.isValid(id)) {
            return response.status(400).json({ success: false, error: true, message: 'Invalid category id' });
        }

        const category = await CategoryModel.findById(id);
        if (!category) {
            return response.status(404).json({ success: false, error: true, message: 'Category not found' });
        }

        // Helper to extract Cloudinary public_id from a secure_url
        const extractPublicId = (imgUrl) => {
            try {
                const url = new URL(imgUrl);
                let pathname = url.pathname || imgUrl;
                // remove leading /
                pathname = pathname.replace(/^\/+/, '');
                // remove version segment like /v123456789/
                pathname = pathname.replace(/\/v\d+\//, '/');
                // strip file extension
                let publicId = pathname.replace(/\.[^/.]+$/, '');
                // remove image/upload/ prefix if present
                publicId = publicId.replace(/^image\/upload\//, '');
                return publicId;
            } catch (e) {
                // fallback: naive last-segment without extension
                const parts = imgUrl.split('/');
                const last = parts[parts.length - 1] || '';
                return last.split('.').slice(0, -1).join('.') || last.split('.')[0];
            }
        };

        // delete images for a category document
        const deleteImages = async (images = []) => {
            for (const img of images || []) {
                if (!img) continue;
                const publicId = extractPublicId(img);
                if (!publicId) continue;
                try {
                    await cloudinary.uploader.destroy(publicId);
                } catch (e) {
                    // log and continue
                    console.error('Cloudinary destroy error for', publicId, e && e.message ? e.message : e);
                }
            }
        };

        // cascade delete children recursively
        const deleteRecursive = async (catId) => {
            const cat = await CategoryModel.findById(catId);
            if (!cat) return;
            // delete images
            await deleteImages(cat.images || []);

            // find children and recurse
            const children = await CategoryModel.find({ parentId: cat._id });
            for (const child of children) {
                await deleteRecursive(child._id);
            }

            // finally remove this category
            await CategoryModel.deleteOne({ _id: cat._id });
        };

        // Default: cascade delete (delete descendants) unless explicitly set to false
        const cascadeParam = (typeof request.query.cascade !== 'undefined') ? request.query.cascade : request.body?.cascade;
        const cascade = (typeof cascadeParam === 'undefined') ? true : String(cascadeParam).toLowerCase() === 'true';

        if (cascade) {
            // remove this category and all descendants
            await deleteRecursive(category._id);
            try {
                if (io) io.emit('categories:changed', { action: 'deleted', id: category._id });
            } catch (e) {
                console.error('Socket emit error (deleteCategory cascade)', e && e.message ? e.message : e);
            }
            return response.status(200).json({ success: true, error: false, message: 'Category and its subcategories deleted' });
        }

        // Non-cascade: reassign direct children to root (parentId = null)
        const children = await CategoryModel.find({ parentId: category._id });
        if (children && children.length > 0) {
            await CategoryModel.updateMany({ parentId: category._id }, { $set: { parentId: null, parentCatName: null } });
        }

        // delete images for the category being removed
        await deleteImages(category.images || []);

        // remove the category itself
        await CategoryModel.deleteOne({ _id: category._id });

        try {
            if (io) io.emit('categories:changed', { action: 'deleted', id: category._id });
        } catch (e) {
            console.error('Socket emit error (deleteCategory non-cascade)', e && e.message ? e.message : e);
        }

        return response.status(200).json({ success: true, error: false, message: 'Category deleted; children (if any) were reassigned to root' });
    } catch (error) {
        console.error('deleteCategory error', error && error.message ? error.message : error);
        return response.status(500).json({ message: error.message || error, error: true, success: false });
    }
}

export async function updatedCategory(request, response) {
    try {
        const { id } = request.params;

        if (!id || !mongoose.Types.ObjectId.isValid(id)) {
            return response.status(400).json({ success: false, error: true, message: 'Invalid category id' });
        }

        const existing = await CategoryModel.findById(id);
        if (!existing) {
            return response.status(404).json({ success: false, error: true, message: 'Category not found' });
        }

        // Handle file uploads (if any)
        const files = request.files || [];
        const uploadedImages = [];
        if (files.length > 0) {
            const options = {
                use_filename: true,
                unique_filename: false,
                overwrite: false,
            };

            for (const file of files) {
                try {
                    const result = await cloudinary.uploader.upload(file.path, options);
                    if (result && result.secure_url) uploadedImages.push(result.secure_url);
                } catch (e) {
                    console.error('Cloudinary upload error', e && e.message ? e.message : e);
                } finally {
                    try {
                        if (file.path && fs.existsSync(file.path)) fs.unlinkSync(file.path);
                    } catch (e) {
                        // ignore
                    }
                }
            }
        }

        // Use safe body reference (in case multer isn't present and body is undefined)
        const body = request.body ?? {};

        // images can be provided as JSON-string or array in body; prefer uploaded images if provided
        let images = uploadedImages.length > 0 ? uploadedImages : body.images;
        if (typeof images === 'string') {
            try {
                images = JSON.parse(images);
            } catch (e) {
                // treat as single-url string
                images = images ? [images] : [];
            }
        }

        // sanitize parentId
        let parentId = body.parentId;
        if (!parentId || String(parentId).trim() === '') parentId = null;

        const updateData = {
            name: body.name ?? existing.name,
            images: images ?? existing.images,
            parentId: parentId,
            parentCatName: body.parentCatName ?? existing.parentCatName
        };

        const category = await CategoryModel.findByIdAndUpdate(id, updateData, { new: true });
        if (!category) {
            return response.status(500).json({ message: 'Category cannot be updated', error: true, success: false });
        }

        // clear shared imagesArr if used elsewhere
        imagesArr = [];

        try {
            if (io) io.emit('categories:changed', { action: 'updated', category });
        } catch (e) {
            console.error('Socket emit error (updatedCategory)', e && e.message ? e.message : e);
        }

        return response.status(200).json({ message: 'Category updated successfully', error: false, success: true, category });
    } catch (error) {
        console.error('updatedCategory error', error && error.message ? error.message : error);
        return response.status(500).json({ message: error.message || error, error: true, success: false });
    }
}
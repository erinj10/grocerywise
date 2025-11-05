import ProductModel from "../models/product.model.js";
import CategoryModel from "../models/category.model.js";
import OrderModel from "../models/order.model.js";
import mongoose from 'mongoose';
import { io } from '../socket.js';
import { v2 as cloudinary } from "cloudinary";
import fs from "fs";

cloudinary.config({
    cloud_name: process.env.cloudinary_Config_Cloud_Name,
    api_key: process.env.cloudinary_Config_api_key,
    api_secret: process.env.cloudinary_Config_api_secret,
    secure: true
});

let imagesArr = [];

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

export async function createProduct(request, response){
    try{
        // Debug: log number of uploaded files for troubleshooting multi-image uploads
        try { console.log('createProduct - uploaded files count:', (request.files || []).length); } catch (e) {}
        // require authenticated user for createdBy/updatedBy
        const userId = request.userId;
        if (!userId) {
            return response.status(401).json({ message: 'Authentication required', error: true, success: false });
        }

        // handle file uploads if present
        imagesArr = [];
        const files = request.files || [];
        if (files.length > 0) {
            const options = {
                use_filename: true,
                unique_filename: false,
                overwrite: false,
            };
            for (const file of files) {
                try {
                    const res = await cloudinary.uploader.upload(file.path, options);
                    if (res && res.secure_url) imagesArr.push(res.secure_url);
                } catch (e) {
                    console.error('Cloudinary upload error', e && e.message ? e.message : e);
                } finally {
                    try { if (file.path && fs.existsSync(file.path)) fs.unlinkSync(file.path); } catch (e) { }
                }
            }
        }

        // safe body
        const body = request.body ?? {};

        // normalize alias names for category/subcategory and images
        const normalized = {
            name: body.name ?? body.productName ?? body.title,
            sku: body.sku ?? body.SKU,
            barcode: body.barcode ?? body.Barcode,
            price: body.price ?? body.pricing,
            stock: body.stock ?? body.qty ?? body.quantity,
            quantity: body.quantity ?? body.qty,
            categoryId: body.categoryId ?? body.catId ?? body.catid ?? body.category,
            catName: body.catName ?? body.catname ?? body.cat ?? body.categoryName ?? body.category,
            subCategoryId: body.subCategoryId ?? body.subCatId ?? body.subcatid ?? body.subcategory,
            subCat: body.subCat ?? body.subcat ?? body.subCategory ?? body.subcategory,
            shipping: body.shipping ?? body.shippingText ?? body.shipping_and_returns ?? '',
            // optional storefront badge fields
            returns: body.returns ?? body.returnsText ?? '',
            dispatch: body.dispatch ?? body.dispatchText ?? '',
            secureCheckout: body.secureCheckout !== undefined ? (body.secureCheckout === 'true' || body.secureCheckout === true) : undefined,
            showShippingBadge: body.showShippingBadge !== undefined ? (body.showShippingBadge === 'true' || body.showShippingBadge === true) : undefined,
            showReturnsBadge: body.showReturnsBadge !== undefined ? (body.showReturnsBadge === 'true' || body.showReturnsBadge === true) : undefined,
            showDispatchBadge: body.showDispatchBadge !== undefined ? (body.showDispatchBadge === 'true' || body.showDispatchBadge === true) : undefined,
            showSecureCheckoutBadge: body.showSecureCheckoutBadge !== undefined ? (body.showSecureCheckoutBadge === 'true' || body.showSecureCheckoutBadge === true) : undefined,
            images: body.images,
            oldPrice: body.oldPrice,
            rating: body.rating,
            isFeatured: body.isFeatured,
            discount: body.discount,
            description: body.description,
        };

        // parse images from body if provided and no uploaded images
        let images = imagesArr.length > 0 ? imagesArr : normalized.images;
        if (typeof images === 'string') {
            // try parse json string, otherwise treat as single url/filename
            try { images = JSON.parse(images); } catch (e) { images = images ? [images] : []; }
        }

        // construct product data
        const productData = {
            name: normalized.name,
            description: normalized.description ?? '',
            shipping: normalized.shipping || '',
            // badge / summary fields
            returns: normalized.returns || '',
            dispatch: normalized.dispatch || '',
            secureCheckout: normalized.secureCheckout === undefined ? true : Boolean(normalized.secureCheckout),
            showShippingBadge: normalized.showShippingBadge === undefined ? true : Boolean(normalized.showShippingBadge),
            showReturnsBadge: normalized.showReturnsBadge === undefined ? true : Boolean(normalized.showReturnsBadge),
            showDispatchBadge: normalized.showDispatchBadge === undefined ? true : Boolean(normalized.showDispatchBadge),
            showSecureCheckoutBadge: normalized.showSecureCheckoutBadge === undefined ? true : Boolean(normalized.showSecureCheckoutBadge),
            price: parseFloat(normalized.price) || 0,
            oldPrice: parseFloat(normalized.oldPrice) || 0,
            sku: normalized.sku,
            barcode: normalized.barcode,
            stock: parseInt(normalized.stock) || 0,
            quantity: parseInt(normalized.quantity) || parseInt(normalized.stock) || 0,
            catName: normalized.catName ?? normalized.categoryId ?? null,
            catId: normalized.categoryId ?? null,
            subCatId: normalized.subCategoryId ?? null,
            subCat: normalized.subCat ?? '',
            images: images ?? [],
            rating: parseFloat(normalized.rating) || 0,
            isFeatured: normalized.isFeatured === 'true' || normalized.isFeatured === true,
            discount: parseFloat(normalized.discount) || 0,
            createdBy: userId,
            updatedBy: userId,
        };

        // Coerce catName to catId if only categoryId provided
        if ((!productData.catName || productData.catName === '') && productData.catId) {
            productData.catName = productData.catId;
        }

        // Try to resolve category id/name to actual Category document
        try {
            // If catId provided as string, try to interpret it as an ObjectId or as a name
            if (productData.catId && typeof productData.catId === 'string') {
                // If it's a valid ObjectId, verify the category exists and fill catName
                if (mongoose.Types.ObjectId.isValid(productData.catId)) {
                    const cat = await CategoryModel.findById(productData.catId).lean();
                    if (cat) {
                        productData.catId = cat._id;
                        productData.catName = cat.name || productData.catName;
                    } else {
                        // Not found by id; maybe the client sent the category name in the catId field
                        const catByName = await CategoryModel.findOne({ name: productData.catId }).lean();
                        if (catByName) {
                            productData.catId = catByName._id;
                            productData.catName = catByName.name;
                        }
                    }
                } else {
                    // catId is not a valid ObjectId; treat as name
                    const catByName = await CategoryModel.findOne({ name: productData.catId }).lean();
                    if (catByName) {
                        productData.catId = catByName._id;
                        productData.catName = catByName.name;
                    }
                }
            }

            // If catName provided but catId missing, try to find category by name
            if ((!productData.catId || productData.catId === null) && productData.catName) {
                const catByName = await CategoryModel.findOne({ name: productData.catName }).lean();
                if (catByName) {
                    productData.catId = catByName._id;
                    productData.catName = catByName.name;
                }
            }

            // Resolve subcategory similarly
            if (productData.subCatId && typeof productData.subCatId === 'string') {
                if (mongoose.Types.ObjectId.isValid(productData.subCatId)) {
                    const sub = await CategoryModel.findById(productData.subCatId).lean();
                    if (sub) {
                        productData.subCatId = sub._id;
                        productData.subCat = sub.name || productData.subCat;
                    } else {
                        const subByName = await CategoryModel.findOne({ name: productData.subCatId }).lean();
                        if (subByName) {
                            productData.subCatId = subByName._id;
                            productData.subCat = subByName.name;
                        }
                    }
                } else {
                    const subByName = await CategoryModel.findOne({ name: productData.subCatId }).lean();
                    if (subByName) {
                        productData.subCatId = subByName._id;
                        productData.subCat = subByName.name;
                    }
                }
            }

            if ((!productData.subCatId || productData.subCatId === null) && productData.subCat) {
                const subByName = await CategoryModel.findOne({ name: productData.subCat }).lean();
                if (subByName) {
                    productData.subCatId = subByName._id;
                    productData.subCat = subByName.name;
                }
            }
        } catch (e) {
            // Ignore resolution errors; validation below will catch missing required fields
            console.warn('Category resolution warning:', e && e.message ? e.message : e);
        }

        // Validate required fields and give clear feedback
    const missing = [];
    if (!productData.name) missing.push('name');
    if (!productData.catName) missing.push('catName');
    if (!productData.catId) missing.push('catId');
    // subCatId is optional now; do not require it here
    if (!productData.sku) missing.push('sku');
    if (!productData.barcode) missing.push('barcode');
    if (!productData.images || !Array.isArray(productData.images) || productData.images.length === 0) missing.push('images');

        if (missing.length > 0) {
            return response.status(400).json({
                message: `Product validation failed: missing required fields: ${missing.join(', ')}`,
                error: true,
                success: false,
                missing
            });
        }

        const product = new ProductModel(productData);
        await product.save();

        imagesArr = [];

        // Notify connected clients that products have changed
        try {
            if (typeof io !== 'undefined' && io) {
                io.emit('products:changed', { product });
            }
        } catch (e) {
            console.warn('Failed to emit socket event for product create', e && e.message ? e.message : e);
        }

        return response.status(201).json({ message: 'Product created successfully', error: false, success: true, product });
    } catch (error) {
        return response.status(500).json({ 
            message: error.message || error, 
            error: true, 
            success: false 
        });
    }
}

export async function getProducts(request, response){
    try{

        const page = parseInt(request.query.page) || 1;
        const perPage = parseInt(request.query.perPage) || 10; // default page size

        // Exclude soft-deleted products by default
        // By default only return products with status 'active' for public consumers.
        // Admin users or requests with ?includeInactive=1 can opt-in to see inactive products.
        const includeInactive = request.query.includeInactive === 'true' || request.query.includeInactive === '1';
        const isAdmin = request.userRole === 'admin' || request.isAdmin === true || request.userIsAdmin === true;
        const baseFilter = { isDeleted: { $ne: true } };
        if (!includeInactive && !isAdmin) {
            baseFilter.status = 'active';
        }

        // compute total count and pages
        const totalPosts = await ProductModel.countDocuments(baseFilter);
        const totalPages = perPage > 0 ? Math.max(1, Math.ceil(totalPosts / perPage)) : 1;

        if (page > totalPages) {
            return response.status(404).json({ 
                message: "Page not found", 
                error: true, 
                success: false 
            });
        }

        // Populate the category reference stored on products (field name: catId)
        const products = await ProductModel.find(baseFilter)
            .populate('catId')
            .skip((page - 1) * perPage)
            .limit(perPage)
            .exec();

        // If no products, return empty list (successful response)
        if (!products || products.length === 0) {
            return response.status(200).json({
                message: "No products found",
                error: false,
                success: true,
                data: [],
                totalPages,
                page
            });
        }

        return response.status(200).json({
            message: "Products fetched successfully",
            error: false,
            success: true,
            data: products,
            totalPages: totalPages,
            page: page
        });

    } catch (error) {
        return response.status(500).json({
            message: error.message || error,
            error: true,
            success: false
        });
    }    
}

export async function getProductsByCatId(request, response) {
    try {
        const page = parseInt(request.query.page) || 1;
        const perPage = parseInt(request.query.perPage) || 10;

        // accept category from query (?catId=) or from route param (:id)
        const catParamRaw = (request.query.catId || request.params.id || '').toString().trim();
        const subParamRaw = request.query.subCatId;
        const minRating = request.query.minRating !== undefined ? parseFloat(request.query.minRating) : null;
        const maxRating = request.query.maxRating !== undefined ? parseFloat(request.query.maxRating) : null;

    const andConditions = [];

    // Exclude soft-deleted products by default
    andConditions.unshift({ isDeleted: { $ne: true } });

        if (catParamRaw) {
            const catVal = catParamRaw;
            if (mongoose.Types.ObjectId.isValid(catVal)) {
                andConditions.push({ catId: new mongoose.Types.ObjectId(catVal) });
            } else {
                const catDoc = await CategoryModel.findOne({ name: catVal }).lean();
                if (catDoc && catDoc._id) {
                    andConditions.push({ catId: new mongoose.Types.ObjectId(catDoc._id) });
                } else {
                    andConditions.push({ $or: [{ catName: catVal }, { catId: catVal }] });
                }
            }
        }

        if (subParamRaw !== undefined && subParamRaw !== "") {
            const subVal = subParamRaw.toString().trim();
            if (mongoose.Types.ObjectId.isValid(subVal)) {
                andConditions.push({ subCatId: new mongoose.Types.ObjectId(subVal) });
            } else {
                const subDoc = await CategoryModel.findOne({ name: subVal }).lean();
                if (subDoc && subDoc._id) {
                    andConditions.push({ subCatId: new mongoose.Types.ObjectId(subDoc._id) });
                } else {
                    andConditions.push({ $or: [{ subCat: subVal }, { subCatId: subVal }] });
                }
            }
        }

        if (minRating !== null || maxRating !== null) {
            const ratingCond = {};
            if (minRating !== null && !isNaN(minRating)) ratingCond.$gte = minRating;
            if (maxRating !== null && !isNaN(maxRating)) ratingCond.$lte = maxRating;
            if (Object.keys(ratingCond).length > 0) andConditions.push({ rating: ratingCond });
        }

        const filter = andConditions.length > 0 ? { $and: andConditions } : {};

        // optional debug mode to help inspect constructed filter
        const debugMode = request.query.debug === 'true' || request.query.debug === '1';
        let debugInfo = null;
        if (debugMode) {
            try {
                const matchedBeforePaging = await ProductModel.countDocuments(filter);
                debugInfo = { filter, matchedBeforePaging };
            } catch (e) {
                debugInfo = { filter, error: e && e.message ? e.message : String(e) };
            }
        }

        const totalPosts = await ProductModel.countDocuments(filter);
        const totalPages = perPage > 0 ? Math.max(1, Math.ceil(totalPosts / perPage)) : 1;

        if (page > totalPages) {
            return response.status(404).json({ message: 'Page not found', error: true, success: false });
        }

        const products = await ProductModel.find(filter)
            .populate({ path: 'catId', select: 'name _id' })
            .populate({ path: 'subCatId', select: 'name _id' })
            .skip((page - 1) * perPage)
            .limit(perPage)
            .exec();

        return response.status(200).json({
            message: 'Products fetched successfully',
            error: false,
            success: true,
            data: products,
            totalPages,
            page
        });
    } catch (error) {
        return response.status(500).json({
            message: error.message || error,
            error: true,
            success: false
        });
    }
}

export async function getProductsBySubCatId(request, response){
    try{

        const page = parseInt(request.query.page) || 1;
        const perPage = parseInt(request.query.perPage) || 10; // default page size

        // Resolve the subcategory param: prefer name lookup when the param is not an ObjectId.
        let subCategoryParam = (request.params.id || '').toString().trim();
        try {
            if (!subCategoryParam) {
                return response.status(400).json({ message: 'Subcategory id or name required', error: true, success: false });
            }

            if (mongoose.Types.ObjectId.isValid(subCategoryParam)) {
                // If it's a valid ObjectId, try to find the category doc but do NOT fail if missing.
                const subDoc = await CategoryModel.findById(subCategoryParam).lean();
                if (subDoc) subCategoryParam = subDoc._id;
                // else: keep as provided and continue to filter products by it
            } else {
                // treat as name
                const subDoc = await CategoryModel.findOne({ name: subCategoryParam }).lean();
                if (subDoc) {
                    subCategoryParam = subDoc._id;
                } else {
                    return response.status(404).json({ message: 'Subcategory not found', error: true, success: false });
                }
            }
        } catch (e) {
            console.warn('Subcategory resolution warning:', e && e.message ? e.message : e);
        }

        // Build flexible filters for subcategory
        const filters = [];
        // match subCat (name)
        filters.push({ subCat: subCategoryParam });

        if (mongoose.Types.ObjectId.isValid(subCategoryParam)) {
            filters.push({ subCatId: new mongoose.Types.ObjectId(subCategoryParam) });
            filters.push({ subCatId: subCategoryParam });
        } else {
            filters.push({ subCatId: subCategoryParam });
        }

        const filter = { $or: filters };

        // optional debug mode
        const debugMode = request.query.debug === 'true' || request.query.debug === '1';
        let debugCounts = null;
        if (debugMode) {
            debugCounts = {};
            try {
                if (mongoose.Types.ObjectId.isValid(subCategoryParam)) {
                    debugCounts.byObjectId = await ProductModel.countDocuments({ subCatId: new mongoose.Types.ObjectId(subCategoryParam) });
                } else {
                    debugCounts.byObjectId = 0;
                }
                debugCounts.bySubIdString = await ProductModel.countDocuments({ subCatId: subCategoryParam });
                debugCounts.bySubName = await ProductModel.countDocuments({ subCat: subCategoryParam });
            } catch (e) {
                debugCounts.error = e && e.message ? e.message : String(e);
            }
        }

        // compute total count and pages for this filter
        const totalPosts = await ProductModel.countDocuments(filter);
        const totalPages = perPage > 0 ? Math.max(1, Math.ceil(totalPosts / perPage)) : 1;

        if (page > totalPages) {
            return response.status(404).json({ 
                message: "Page not found", 
                error: true, 
                success: false 
            });
        }

        const products = await ProductModel.find(filter)
            .populate({ path: 'subCatId', select: 'name _id' })
            .populate({ path: 'catId', select: 'name _id' })
            .skip((page - 1) * perPage)
            .limit(perPage)
            .exec();

        if (!products || products.length === 0) {
            const resObj = {
                message: "No products found",
                error: false,
                success: true,
                data: [],
                totalPages,
                page
            };
            if (debugMode) resObj.debugCounts = debugCounts;
            return response.status(200).json(resObj);
        }

        const resObj = {
            message: "Products fetched successfully",
            error: false,
            success: true,
            data: products,
            totalPages: totalPages,
            page: page
        };
        if (debugMode) resObj.debugCounts = debugCounts;
        return response.status(200).json(resObj);

    } catch (error) {
        return response.status(500).json({
            message: error.message || error,
            error: true,
            success: false
        });
    }
}

export async function getProductsByCatName(request, response){
    try {
        const page = parseInt(request.query.page) || 1;
        const perPage = parseInt(request.query.perPage) || 10;

        // Accept category name from query (?name=) or from route param
        let catNameParam = (request.query.name || request.params.name || '').toString().trim();
        if (!catNameParam) {
            return response.status(400).json({ message: 'Category name required (use ?name= or route param)', error: true, success: false });
        }

        // Try to find a category doc by this name
        let catDoc = null;
        try { catDoc = await CategoryModel.findOne({ name: catNameParam }).lean(); } catch (e) { /* ignore */ }

        // Build filters: match catName or catId (objectId or string)
        const filters = [];
        filters.push({ catName: catNameParam });
        if (catDoc && catDoc._id) {
            filters.push({ catId: new mongoose.Types.ObjectId(catDoc._id) });
            filters.push({ catId: catDoc._id.toString() });
        }

        const filter = { $or: filters };

        // optional debug
        const debugMode = request.query.debug === 'true' || request.query.debug === '1';
        let debugCounts = null;
        if (debugMode) {
            debugCounts = {};
            try {
                debugCounts.byCatName = await ProductModel.countDocuments({ catName: catNameParam });
                if (catDoc && catDoc._id) {
                    debugCounts.byObjectId = await ProductModel.countDocuments({ catId: new mongoose.Types.ObjectId(catDoc._id) });
                    debugCounts.byCatIdString = await ProductModel.countDocuments({ catId: catDoc._id.toString() });
                } else {
                    debugCounts.byObjectId = 0;
                    debugCounts.byCatIdString = 0;
                }
            } catch (e) {
                debugCounts.error = e && e.message ? e.message : String(e);
            }
        }

        const totalPosts = await ProductModel.countDocuments(filter);
        const totalPages = perPage > 0 ? Math.max(1, Math.ceil(totalPosts / perPage)) : 1;

        if (page > totalPages) {
            return response.status(404).json({ message: 'Page not found', error: true, success: false });
        }

        const products = await ProductModel.find(filter)
            .populate('catId')
            .skip((page - 1) * perPage)
            .limit(perPage)
            .exec();

        if (!products || products.length === 0) {
            const resObj = { message: 'No products found', error: false, success: true, data: [], totalPages, page };
            if (debugMode) resObj.debugCounts = debugCounts;
            return response.status(200).json(resObj);
        }

        const resObj = { message: 'Products fetched successfully', error: false, success: true, data: products, totalPages, page };
        if (debugMode) resObj.debugCounts = debugCounts;
        return response.status(200).json(resObj);

    } catch (error) {
        return response.status(500).json({ message: error.message || error, error: true, success: false });
    }
}

export async function getProductsByPrice(request, response) {
    try {
        const page = parseInt(request.query.page) || 1;
        const perPage = parseInt(request.query.perPage) || 10;

        const catParam = request.query.catId;
        const subParam = request.query.subCatId;
        const minPrice = request.query.minPrice !== undefined ? parseFloat(request.query.minPrice) : null;
        const maxPrice = request.query.maxPrice !== undefined ? parseFloat(request.query.maxPrice) : null;

    const andConditions = [];

    // Exclude soft-deleted products by default
    andConditions.unshift({ isDeleted: { $ne: true } });

    // Resolve category filter if provided
        if (catParam !== undefined && catParam !== "") {
            const catVal = catParam.toString().trim();
            if (mongoose.Types.ObjectId.isValid(catVal)) {
                andConditions.push({ catId: new mongoose.Types.ObjectId(catVal) });
            } else {
                // try find category by name
                const catDoc = await CategoryModel.findOne({ name: catVal }).lean();
                if (catDoc && catDoc._id) {
                    andConditions.push({ catId: new mongoose.Types.ObjectId(catDoc._id) });
                } else {
                    // match by catName or stored catId string
                    andConditions.push({ $or: [{ catName: catVal }, { catId: catVal }] });
                }
            }
        }

        // Resolve subcategory filter if provided
        if (subParam !== undefined && subParam !== "") {
            const subVal = subParam.toString().trim();
            if (mongoose.Types.ObjectId.isValid(subVal)) {
                andConditions.push({ subCatId: new mongoose.Types.ObjectId(subVal) });
            } else {
                const subDoc = await CategoryModel.findOne({ name: subVal }).lean();
                if (subDoc && subDoc._id) {
                    andConditions.push({ subCatId: new mongoose.Types.ObjectId(subDoc._id) });
                } else {
                    andConditions.push({ $or: [{ subCat: subVal }, { subCatId: subVal }] });
                }
            }
        }

        // Price range condition
        if (minPrice !== null || maxPrice !== null) {
            const priceCond = {};
            if (minPrice !== null && !isNaN(minPrice)) priceCond.$gte = minPrice;
            if (maxPrice !== null && !isNaN(maxPrice)) priceCond.$lte = maxPrice;
            if (Object.keys(priceCond).length > 0) andConditions.push({ price: priceCond });
        }

        const filter = andConditions.length > 0 ? { $and: andConditions } : {};

        // optional debug mode to help inspect constructed filter
        const debugMode = request.query.debug === 'true' || request.query.debug === '1';
        let debugInfo = null;
        if (debugMode) {
            try {
                const matchedBeforePaging = await ProductModel.countDocuments(filter);
                debugInfo = { filter, matchedBeforePaging };
            } catch (e) {
                debugInfo = { filter, error: e && e.message ? e.message : String(e) };
            }
        }

        const totalPosts = await ProductModel.countDocuments(filter);
        const totalPages = perPage > 0 ? Math.max(1, Math.ceil(totalPosts / perPage)) : 1;

        if (page > totalPages) {
            return response.status(404).json({ message: 'Page not found', error: true, success: false });
        }

        const products = await ProductModel.find(filter)
            .populate({ path: 'catId', select: 'name _id' })
            .populate({ path: 'subCatId', select: 'name _id' })
            .skip((page - 1) * perPage)
            .limit(perPage)
            .exec();

        return response.status(200).json({
            message: 'Products fetched successfully',
            error: false,
            success: true,
            data: products,
            totalPages,
            page
        });
    } catch (error) {
        return response.status(500).json({ message: error.message || error, error: true, success: false });
    }
}

export async function getProductsByRating(request, response) {
    try {
        const page = parseInt(request.query.page) || 1;
        const perPage = parseInt(request.query.perPage) || 10;

        const catParam = request.query.catId || request.params.catId || request.params.id;
        const subParam = request.query.subCatId || request.params.subCatId;
        // Support shorthand `rating` param (treat as minimum rating) in addition to minRating/maxRating
        const ratingParam = request.query.rating !== undefined ? request.query.rating : null;
        let minRating = request.query.minRating !== undefined ? parseFloat(request.query.minRating) : null;
        let maxRating = request.query.maxRating !== undefined ? parseFloat(request.query.maxRating) : null;
        if (ratingParam !== null && ratingParam !== '') {
            const parsed = parseFloat(ratingParam);
            if (!isNaN(parsed)) {
                // if user supplies `rating`, treat it as minimum threshold
                minRating = parsed;
            }
        }


    const andConditions = [];

    // Exclude soft-deleted products by default
    andConditions.unshift({ isDeleted: { $ne: true } });

        // Resolve category filter if provided
        if (catParam !== undefined && catParam !== "" && catParam !== null) {
            const catVal = catParam.toString().trim();
            if (mongoose.Types.ObjectId.isValid(catVal)) {
                andConditions.push({ catId: new mongoose.Types.ObjectId(catVal) });
            } else {
                const catDoc = await CategoryModel.findOne({ name: catVal }).lean();
                if (catDoc && catDoc._id) {
                    andConditions.push({ catId: new mongoose.Types.ObjectId(catDoc._id) });
                } else {
                    andConditions.push({ $or: [{ catName: catVal }, { catId: catVal }] });
                }
            }
        }

        // Resolve subcategory filter if provided
        if (subParam !== undefined && subParam !== "" && subParam !== null) {
            const subVal = subParam.toString().trim();
            if (mongoose.Types.ObjectId.isValid(subVal)) {
                andConditions.push({ subCatId: new mongoose.Types.ObjectId(subVal) });
            } else {
                const subDoc = await CategoryModel.findOne({ name: subVal }).lean();
                if (subDoc && subDoc._id) {
                    andConditions.push({ subCatId: new mongoose.Types.ObjectId(subDoc._id) });
                } else {
                    andConditions.push({ $or: [{ subCat: subVal }, { subCatId: subVal }] });
                }
            }
        }

        // Rating range
        if (minRating !== null || maxRating !== null) {
            const ratingCond = {};
            if (minRating !== null && !isNaN(minRating)) ratingCond.$gte = minRating;
            if (maxRating !== null && !isNaN(maxRating)) ratingCond.$lte = maxRating;
            if (Object.keys(ratingCond).length > 0) andConditions.push({ rating: ratingCond });
        }

    const filter = andConditions.length > 0 ? { $and: andConditions } : { isDeleted: { $ne: true } };

        // optional debug mode to help inspect constructed filter
        const debugMode = request.query.debug === 'true' || request.query.debug === '1';
        let debugInfo = null;
        if (debugMode) {
            try {
                const matchedBeforePaging = await ProductModel.countDocuments(filter);
                debugInfo = { filter, matchedBeforePaging };
            } catch (e) {
                debugInfo = { filter, error: e && e.message ? e.message : String(e) };
            }
        }

        const totalPosts = await ProductModel.countDocuments(filter);
        const totalPages = perPage > 0 ? Math.max(1, Math.ceil(totalPosts / perPage)) : 1;

        if (page > totalPages) {
            return response.status(404).json({ message: 'Page not found', error: true, success: false });
        }

        const products = await ProductModel.find(filter)
            .populate({ path: 'catId', select: 'name _id' })
            .populate({ path: 'subCatId', select: 'name _id' })
            .skip((page - 1) * perPage)
            .limit(perPage)
            .exec();

        if (!products || products.length === 0) {
            const resObj = { message: 'No products found', error: false, success: true, data: [], totalPages, page };
            if (debugMode) resObj.debug = debugInfo;
            return response.status(200).json(resObj);
        }

        const resObj = { message: 'Products fetched successfully', error: false, success: true, data: products, totalPages, page };
        if (debugMode) resObj.debug = debugInfo;
        return response.status(200).json(resObj);
    } catch (error) {
        return response.status(500).json({ message: error.message || error, error: true, success: false });
    }
}

export async function getProductsCount(request, response) {
    try {
        // Accept filters from query params
        const catParam = request.query.catId || request.params.catId || request.query.catName || request.params.name || null;
        const subParam = request.query.subCatId || request.params.subCatId || request.query.subName || null;
        const minPrice = request.query.minPrice !== undefined ? parseFloat(request.query.minPrice) : null;
        const maxPrice = request.query.maxPrice !== undefined ? parseFloat(request.query.maxPrice) : null;
        const minRating = request.query.minRating !== undefined ? parseFloat(request.query.minRating) : null;
        const maxRating = request.query.maxRating !== undefined ? parseFloat(request.query.maxRating) : null;

    const andConditions = [];

    // Exclude soft-deleted products by default
    andConditions.unshift({ isDeleted: { $ne: true } });

    // Resolve category filter if provided
        if (catParam !== undefined && catParam !== null && String(catParam).trim() !== '') {
            const catVal = String(catParam).trim();
            if (mongoose.Types.ObjectId.isValid(catVal)) {
                andConditions.push({ catId: new mongoose.Types.ObjectId(catVal) });
            } else {
                const catDoc = await CategoryModel.findOne({ name: catVal }).lean();
                if (catDoc && catDoc._id) {
                    andConditions.push({ catId: new mongoose.Types.ObjectId(catDoc._id) });
                } else {
                    andConditions.push({ $or: [{ catName: catVal }, { catId: catVal }] });
                }
            }
        }

        // Resolve subcategory filter if provided
        if (subParam !== undefined && subParam !== null && String(subParam).trim() !== '') {
            const subVal = String(subParam).trim();
            if (mongoose.Types.ObjectId.isValid(subVal)) {
                andConditions.push({ subCatId: new mongoose.Types.ObjectId(subVal) });
            } else {
                const subDoc = await CategoryModel.findOne({ name: subVal }).lean();
                if (subDoc && subDoc._id) {
                    andConditions.push({ subCatId: new mongoose.Types.ObjectId(subDoc._id) });
                } else {
                    andConditions.push({ $or: [{ subCat: subVal }, { subCatId: subVal }] });
                }
            }
        }

        // Price range
        if (minPrice !== null || maxPrice !== null) {
            const priceCond = {};
            if (minPrice !== null && !isNaN(minPrice)) priceCond.$gte = minPrice;
            if (maxPrice !== null && !isNaN(maxPrice)) priceCond.$lte = maxPrice;
            if (Object.keys(priceCond).length > 0) andConditions.push({ price: priceCond });
        }

        // Rating range
        if (minRating !== null || maxRating !== null) {
            const ratingCond = {};
            if (minRating !== null && !isNaN(minRating)) ratingCond.$gte = minRating;
            if (maxRating !== null && !isNaN(maxRating)) ratingCond.$lte = maxRating;
            if (Object.keys(ratingCond).length > 0) andConditions.push({ rating: ratingCond });
        }

    const filter = andConditions.length > 0 ? { $and: andConditions } : { isDeleted: { $ne: true } };

        // optional debug mode
        const debugMode = request.query.debug === 'true' || request.query.debug === '1';
        let debugInfo = null;
        if (debugMode) {
            try {
                const matched = await ProductModel.countDocuments(filter);
                debugInfo = { filter, matched };
            } catch (e) {
                debugInfo = { filter, error: e && e.message ? e.message : String(e) };
            }
        }

        const count = await ProductModel.countDocuments(filter);

        const res = { message: 'Products count fetched', error: false, success: true, count };
        if (debugMode) res.debug = debugInfo;
        return response.status(200).json(res);
    } catch (error) {
        return response.status(500).json({ 
            message: error.message || error, 
            error: true, 
            success: false 
        });
    }
}

export async function getFeaturedProducts(request, response) {
    try {
        const page = parseInt(request.query.page) || 1;
        const perPage = parseInt(request.query.perPage) || 10;

        const catParam = request.query.catId || request.query.catName || request.params.catId || null;
        const subParam = request.query.subCatId || request.query.subName || request.params.subCatId || null;


    const andConditions = [{ isFeatured: true }];

    // Exclude soft-deleted products by default
    andConditions.unshift({ isDeleted: { $ne: true } });

        // Resolve category filter if provided
        if (catParam !== undefined && catParam !== null && String(catParam).trim() !== '') {
            const catVal = String(catParam).trim();
            if (mongoose.Types.ObjectId.isValid(catVal)) {
                andConditions.push({ catId: new mongoose.Types.ObjectId(catVal) });
            } else {
                const catDoc = await CategoryModel.findOne({ name: catVal }).lean();
                if (catDoc && catDoc._id) {
                    andConditions.push({ catId: new mongoose.Types.ObjectId(catDoc._id) });
                } else {
                    andConditions.push({ $or: [{ catName: catVal }, { catId: catVal }] });
                }
            }
        }

        // Resolve subcategory filter if provided
        if (subParam !== undefined && subParam !== null && String(subParam).trim() !== '') {
            const subVal = String(subParam).trim();
            if (mongoose.Types.ObjectId.isValid(subVal)) {
                andConditions.push({ subCatId: new mongoose.Types.ObjectId(subVal) });
            } else {
                const subDoc = await CategoryModel.findOne({ name: subVal }).lean();
                if (subDoc && subDoc._id) {
                    andConditions.push({ subCatId: new mongoose.Types.ObjectId(subDoc._id) });
                } else {
                    andConditions.push({ $or: [{ subCat: subVal }, { subCatId: subVal }] });
                }
            }
        }

    const filter = andConditions.length > 0 ? { $and: andConditions } : { isFeatured: true, isDeleted: { $ne: true } };

        // optional debug
        const debugMode = request.query.debug === 'true' || request.query.debug === '1';
        let debugInfo = null;
        if (debugMode) {
            try {
                const matchedBeforePaging = await ProductModel.countDocuments(filter);
                debugInfo = { filter, matchedBeforePaging };
            } catch (e) {
                debugInfo = { filter, error: e && e.message ? e.message : String(e) };
            }
        }

        const totalPosts = await ProductModel.countDocuments(filter);
        const totalPages = perPage > 0 ? Math.max(1, Math.ceil(totalPosts / perPage)) : 1;

        if (page > totalPages) {
            return response.status(404).json({ message: 'Page not found', error: true, success: false });
        }

        const products = await ProductModel.find(filter)
            .populate({ path: 'catId', select: 'name _id' })
            .populate({ path: 'subCatId', select: 'name _id' })
            .skip((page - 1) * perPage)
            .limit(perPage)
            .exec();

        const resObj = {
            message: 'Featured products fetched successfully',
            error: false,
            success: true,
            data: products,
            totalPages,
            page
        };
        if (debugMode) resObj.debug = debugInfo;
        return response.status(200).json(resObj);
    } catch (error) {
        return response.status(500).json({ 
            message: error.message || error, 
            error: true, 
            success: false 
        });
    }
}


export async function deleteProduct(request, response) {
    try {
        const userId = request.userId;
        if (!userId) {
            return response.status(401).json({ message: 'Authentication required', error: true, success: false });
        }

        const id = request.params.id || request.query.id;
        if (!id) {
            return response.status(400).json({ message: 'Product id required', error: true, success: false });
        }

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return response.status(400).json({ message: 'Invalid product id', error: true, success: false });
        }

        const product = await ProductModel.findById(id);
        if (!product) {
            return response.status(404).json({ message: 'Product not found', error: true, success: false });
        }

        // Check for hard-delete flag
        const hardDelete = request.query.hard === 'true' || request.query.hard === '1';

        // Basic authorization for hard delete: allow if requester is the creator or an admin flag is present on the request
        const isAdmin = request.userRole === 'admin' || request.isAdmin === true || request.userIsAdmin === true;
        if (hardDelete) {
            if (!isAdmin && String(product.createdBy) !== String(userId)) {
                return response.status(403).json({ message: 'Not authorized to permanently delete this product', error: true, success: false });
            }

            // Permanently remove the document
            await ProductModel.findByIdAndDelete(id);
            return response.status(200).json({ message: 'Product permanently deleted', error: false, success: true });
        }

    // Soft delete: mark as deleted and record who deleted
    product.isDeleted = true;
    product.deletedAt = new Date();
    product.deletedBy = userId;

    await product.save();

    // Notify clients that products changed
    try {
        if (typeof io !== 'undefined' && io) io.emit('products:changed', { product });
    } catch (e) {
        console.warn('Failed to emit socket event for product delete', e && e.message ? e.message : e);
    }

    return response.status(200).json({ message: 'Product deleted (soft)', error: false, success: true, product });
    } catch (error) {
        return response.status(500).json({ message: error.message || error, error: true, success: false });
    }
}

export async function getSingleProduct(request, response) {
    try {
        // Support lookup by id (route param or query), sku, barcode, or name
        const idParam = request.params.id || request.query.id || request.query._id || null;
        const skuParam = request.query.sku || request.params.sku || null;
        const barcodeParam = request.query.barcode || request.params.barcode || null;
        const nameParam = request.query.name || request.params.name || null;

        // Allow includeDeleted=true to return soft-deleted items
        const includeDeleted = request.query.includeDeleted === 'true' || request.query.includeDeleted === '1';

        let filter = {};

        if (idParam) {
            if (!mongoose.Types.ObjectId.isValid(idParam)) {
                return response.status(400).json({ message: 'Invalid id provided', error: true, success: false });
            }
            filter = { _id: new mongoose.Types.ObjectId(idParam) };
        } else if (skuParam) {
            filter = { sku: String(skuParam).trim() };
        } else if (barcodeParam) {
            filter = { barcode: String(barcodeParam).trim() };
        } else if (nameParam) {
            filter = { name: String(nameParam).trim() };
        } else {
            return response.status(400).json({ message: 'Provide id, sku, barcode, or name to look up product', error: true, success: false });
        }

        if (!includeDeleted) {
            filter.isDeleted = { $ne: true };
        }

        const product = await ProductModel.findOne(filter)
            .populate({ path: 'catId', select: 'name _id' })
            .populate({ path: 'subCatId', select: 'name _id' })
            .lean()
            .exec();

        if (!product) {
            return response.status(404).json({ message: 'Product not found', error: true, success: false });
        }

        return response.status(200).json({ message: 'Product fetched', error: false, success: true, product });
    } catch (error) {
        return response.status(500).json({ message: error.message || error, error: true, success: false });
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

export async function updateProduct(request, response) {
    try {
        // Debug: log number of uploaded files for troubleshooting multi-image uploads
        try { console.log('updateProduct - uploaded files count:', (request.files || []).length); } catch (e) {}
        const userId = request.userId;
        if (!userId) {
            return response.status(401).json({ message: 'Authentication required', error: true, success: false });
        }

        const id = request.params.id || request.query.id || (request.body && request.body.id);
        if (!id) {
            return response.status(400).json({ message: 'Product id required', error: true, success: false });
        }
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return response.status(400).json({ message: 'Invalid product id', error: true, success: false });
        }

        // Find existing product (exclude soft-deleted by default)
        const includeDeleted = request.query.includeDeleted === 'true' || request.query.includeDeleted === '1';
        const baseFind = includeDeleted ? {} : { isDeleted: { $ne: true } };
        const existing = await ProductModel.findOne({ _id: id, ...baseFind });
        if (!existing) {
            return response.status(404).json({ message: 'Product not found', error: true, success: false });
        }

        // Handle uploaded images (append unless imagesReplace=true)
        let newImages = [];
        const files = request.files || [];
        if (files.length > 0) {
            const options = { use_filename: true, unique_filename: false, overwrite: false };
            for (const file of files) {
                try {
                    const res = await cloudinary.uploader.upload(file.path, options);
                    if (res && res.secure_url) newImages.push(res.secure_url);
                } catch (e) {
                    console.warn('Cloudinary upload failed', e && e.message ? e.message : e);
                } finally {
                    try { if (file.path && fs.existsSync(file.path)) fs.unlinkSync(file.path); } catch (e) { }
                }
            }
        }

        const body = request.body || {};
        const normalized = {
            name: body.name ?? body.productName ?? body.title,
            sku: body.sku ?? body.SKU,
            barcode: body.barcode ?? body.Barcode,
            price: body.price ?? body.pricing,
            stock: body.stock ?? body.qty ?? body.quantity,
            quantity: body.quantity ?? body.qty,
            categoryId: body.categoryId ?? body.catId ?? body.catid ?? body.category,
            catName: body.catName ?? body.catname ?? body.cat ?? body.categoryName ?? body.category,
            subCategoryId: body.subCategoryId ?? body.subCatId ?? body.subcatid ?? body.subcategory,
            subCat: body.subCat ?? body.subcat ?? body.subCategory ?? body.subcategory,
            images: body.images,
            imagesReplace: body.imagesReplace === 'true' || body.imagesReplace === true,
            // allow updating product status (active/inactive) from admin UI
            status: body.status ?? body.productStatus ?? body.state,
            shipping: body.shipping ?? body.shippingText ?? body.shipping_and_returns ?? undefined,
            // storefront badge fields
            returns: body.returns ?? body.returnsText ?? undefined,
            dispatch: body.dispatch ?? body.dispatchText ?? undefined,
            secureCheckout: body.secureCheckout !== undefined ? (body.secureCheckout === 'true' || body.secureCheckout === true) : undefined,
            showShippingBadge: body.showShippingBadge !== undefined ? (body.showShippingBadge === 'true' || body.showShippingBadge === true) : undefined,
            showReturnsBadge: body.showReturnsBadge !== undefined ? (body.showReturnsBadge === 'true' || body.showReturnsBadge === true) : undefined,
            showDispatchBadge: body.showDispatchBadge !== undefined ? (body.showDispatchBadge === 'true' || body.showDispatchBadge === true) : undefined,
            showSecureCheckoutBadge: body.showSecureCheckoutBadge !== undefined ? (body.showSecureCheckoutBadge === 'true' || body.showSecureCheckoutBadge === true) : undefined,
            oldPrice: body.oldPrice,
            rating: body.rating,
            isFeatured: body.isFeatured,
            discount: body.discount,
            description: body.description,
        };

        const update = {};
        if (normalized.name) update.name = normalized.name;
        if (normalized.description !== undefined) update.description = normalized.description;
        if (normalized.shipping !== undefined) update.shipping = normalized.shipping;
        if (normalized.returns !== undefined) update.returns = normalized.returns;
        if (normalized.dispatch !== undefined) update.dispatch = normalized.dispatch;
        if (normalized.secureCheckout !== undefined) update.secureCheckout = (normalized.secureCheckout === 'true' || normalized.secureCheckout === true);
        if (normalized.showShippingBadge !== undefined) update.showShippingBadge = (normalized.showShippingBadge === 'true' || normalized.showShippingBadge === true);
        if (normalized.showReturnsBadge !== undefined) update.showReturnsBadge = (normalized.showReturnsBadge === 'true' || normalized.showReturnsBadge === true);
        if (normalized.showDispatchBadge !== undefined) update.showDispatchBadge = (normalized.showDispatchBadge === 'true' || normalized.showDispatchBadge === true);
        if (normalized.showSecureCheckoutBadge !== undefined) update.showSecureCheckoutBadge = (normalized.showSecureCheckoutBadge === 'true' || normalized.showSecureCheckoutBadge === true);
        if (normalized.price !== undefined) update.price = parseFloat(normalized.price) || 0;
        if (normalized.oldPrice !== undefined) update.oldPrice = parseFloat(normalized.oldPrice) || 0;
        if (normalized.sku) update.sku = normalized.sku;
        if (normalized.barcode) update.barcode = normalized.barcode;
        if (normalized.stock !== undefined) update.stock = parseInt(normalized.stock) || 0;
        if (normalized.quantity !== undefined) update.quantity = parseInt(normalized.quantity) || update.stock || 0;
        if (normalized.rating !== undefined) update.rating = parseFloat(normalized.rating) || 0;
        if (normalized.isFeatured !== undefined) update.isFeatured = (normalized.isFeatured === 'true' || normalized.isFeatured === true);
        if (normalized.discount !== undefined) update.discount = parseFloat(normalized.discount) || 0;

        // allow toggling product visibility/status (e.g. 'active' / 'inactive')
        if (normalized.status !== undefined && normalized.status !== null && String(normalized.status).trim() !== '') {
            // Normalize boolean-like values to status strings when applicable
            const st = String(normalized.status).trim();
            if (st === 'true' || st === '1') {
                update.status = 'active';
            } else if (st === 'false' || st === '0') {
                update.status = 'inactive';
            } else {
                update.status = st;
            }
        }

        // Images handling
        let finalImages = existing.images && Array.isArray(existing.images) ? [...existing.images] : [];
        if (normalized.imagesReplace) finalImages = [];
        if (Array.isArray(normalized.images)) finalImages = finalImages.concat(normalized.images);
        // Support replacing at a specific index via imagesReplaceIndex (body or query)
        const imagesReplaceIndexRaw = body.imagesReplaceIndex ?? request.query.imagesReplaceIndex;
        const imagesReplaceIndex = imagesReplaceIndexRaw !== undefined && imagesReplaceIndexRaw !== null && imagesReplaceIndexRaw !== ''
            ? parseInt(String(imagesReplaceIndexRaw), 10)
            : null;

        if (newImages.length > 0) {
            if (imagesReplaceIndex !== null && !isNaN(imagesReplaceIndex)) {
                // Replace starting at the requested index sequentially
                for (let i = 0; i < newImages.length; i++) {
                    const idx = imagesReplaceIndex + i;
                    if (idx >= 0 && idx < finalImages.length) {
                        finalImages[idx] = newImages[i];
                    } else if (idx === finalImages.length) {
                        finalImages.push(newImages[i]);
                    } else if (idx > finalImages.length) {
                        // if index is beyond current array, pad with nulls and insert
                        while (finalImages.length < idx) finalImages.push(null);
                        finalImages.push(newImages[i]);
                    } else {
                        // negative index, treat as prepend
                        finalImages.unshift(newImages[i]);
                    }
                }
            } else {
                finalImages = finalImages.concat(newImages);
            }
        }
        // Support removing specific images by index via imagesRemoveIndex (comma-separated indexes)
        const imagesRemoveIndexRaw = body.imagesRemoveIndex ?? request.query.imagesRemoveIndex;
        let removedImages = [];
        if (imagesRemoveIndexRaw !== undefined && imagesRemoveIndexRaw !== null && String(imagesRemoveIndexRaw).trim() !== '') {
            // parse comma-separated indexes
            const idxParts = String(imagesRemoveIndexRaw).split(',').map(s => s.trim()).filter(s => s !== '');
            const idxNumbers = idxParts.map(s => parseInt(s, 10)).filter(n => !isNaN(n));
            // remove in descending order to keep indices stable
            idxNumbers.sort((a,b) => b - a);
            for (const idx of idxNumbers) {
                if (idx >= 0 && idx < finalImages.length) {
                    const removed = finalImages.splice(idx, 1)[0];
                    if (removed) removedImages.push(removed);
                }
            }
        }

        // Optionally delete removed images from Cloudinary when requested
        const deleteRemovedFromCloud = (body.deleteRemovedFromCloud === 'true' || body.deleteRemovedFromCloud === true) || (request.query.deleteRemovedFromCloud === 'true' || request.query.deleteRemovedFromCloud === '1');
        if (deleteRemovedFromCloud && removedImages.length > 0) {
            for (const imgUrl of removedImages) {
                try {
                    const urlArr = String(imgUrl).split('/');
                    const image = urlArr[urlArr.length - 1] || '';
                    const publicId = image.split('.')[0];
                    if (publicId) {
                        await cloudinary.uploader.destroy(publicId);
                    }
                } catch (e) {
                    console.warn('Failed to delete image from Cloudinary:', e && e.message ? e.message : e);
                }
            }
        }

        if (finalImages.length > 0) update.images = finalImages;

        // Resolve category/subcategory
        try {
            if (normalized.categoryId && typeof normalized.categoryId === 'string') {
                if (mongoose.Types.ObjectId.isValid(normalized.categoryId)) {
                    const cat = await CategoryModel.findById(normalized.categoryId).lean();
                    if (cat) { update.catId = cat._id; update.catName = cat.name || update.catName; }
                    else {
                        const catByName = await CategoryModel.findOne({ name: normalized.categoryId }).lean();
                        if (catByName) { update.catId = catByName._id; update.catName = catByName.name; }
                    }
                } else {
                    const catByName = await CategoryModel.findOne({ name: normalized.categoryId }).lean();
                    if (catByName) { update.catId = catByName._id; update.catName = catByName.name; }
                }
            }
            if ((!update.catId || !update.catName) && normalized.catName) {
                const catByName = await CategoryModel.findOne({ name: normalized.catName }).lean();
                if (catByName) { update.catId = catByName._id; update.catName = catByName.name; }
            }

            if (normalized.subCategoryId && typeof normalized.subCategoryId === 'string') {
                if (mongoose.Types.ObjectId.isValid(normalized.subCategoryId)) {
                    const sub = await CategoryModel.findById(normalized.subCategoryId).lean();
                    if (sub) { update.subCatId = sub._id; update.subCat = sub.name || update.subCat; }
                    else {
                        const subByName = await CategoryModel.findOne({ name: normalized.subCategoryId }).lean();
                        if (subByName) { update.subCatId = subByName._id; update.subCat = subByName.name; }
                    }
                } else {
                    const subByName = await CategoryModel.findOne({ name: normalized.subCategoryId }).lean();
                    if (subByName) { update.subCatId = subByName._id; update.subCat = subByName.name; }
                }
            }
            if ((!update.subCatId || !update.subCat) && normalized.subCat) {
                const subByName = await CategoryModel.findOne({ name: normalized.subCat }).lean();
                if (subByName) { update.subCatId = subByName._id; update.subCat = subByName.name; }
            }
        } catch (e) {
            console.warn('Category resolution warning during update:', e && e.message ? e.message : e);
        }

        update.updatedBy = userId;
        update.dateUpdated = new Date();

        const updated = await ProductModel.findByIdAndUpdate(id, { $set: update }, { new: true })
            .populate({ path: 'catId', select: 'name _id' })
            .populate({ path: 'subCatId', select: 'name _id' })
            .lean()
            .exec();

        // Notify clients that products changed
        try {
            if (typeof io !== 'undefined' && io) io.emit('products:changed', { product: updated });
        } catch (e) {
            console.warn('Failed to emit socket event for product update', e && e.message ? e.message : e);
        }

        return response.status(200).json({ message: 'Product updated', error: false, success: true, product: updated });
    } catch (error) {
        return response.status(500).json({ message: error.message || error, error: true, success: false });
    }
}

// Reviews API: get/add/update/delete/export/import
export async function getReviews(request, response) {
    try {
        const id = request.params.id;
        if (!mongoose.Types.ObjectId.isValid(id)) return response.status(400).json({ message: 'Invalid product id', error: true, success: false });
        const product = await ProductModel.findById(id).lean();
        if (!product) return response.status(404).json({ message: 'Product not found', error: true, success: false });
        return response.status(200).json({ message: 'Reviews fetched', error: false, success: true, reviews: product.reviews || [] });
    } catch (error) {
        return response.status(500).json({ message: error.message || error, error: true, success: false });
    }
}

export async function addReview(request, response) {
    try {
        const id = request.params.id;
        if (!mongoose.Types.ObjectId.isValid(id)) return response.status(400).json({ message: 'Invalid product id', error: true, success: false });
        const product = await ProductModel.findById(id);
        if (!product) return response.status(404).json({ message: 'Product not found', error: true, success: false });
        const body = request.body || {};
        // Validate media to prevent storing ephemeral blob/object URLs which aren't usable after navigation
        const incomingMedia = Array.isArray(body.media) ? body.media : (body.media ? [body.media] : []);
        if (Array.isArray(incomingMedia) && incomingMedia.some(m => m && typeof m.url === 'string' && m.url.startsWith('blob:'))) {
            return response.status(400).json({ message: 'Review media contains unsupported blob/object URLs. Please upload files using the uploadImages endpoint before submitting the review.', error: true, success: false });
        }

        const review = {
            userId: request.userId,
            name: body.name || (request.userName || 'Anonymous'),
            avatar: body.avatar || '',
            rating: body.rating ? parseFloat(body.rating) : 0,
            comment: body.comment || '',
            date: body.date ? new Date(body.date) : new Date(),
            helpful: body.helpful ? parseInt(body.helpful) : 0,
            media: incomingMedia,
            approved: body.approved === undefined ? true : Boolean(body.approved),
        };

        // Ensure userId is set - fallback to request.userId if not provided via body
        if (!review.userId) {
            review.userId = request.userId;
        }
        product.reviews = product.reviews || [];
        product.reviews.unshift(review);
        // Recalculate rating and ratingCount (use approved reviews where available)
        try {
            const reviews = product.reviews || [];
            const approved = reviews.filter(r => r.approved !== false);
            const count = approved.length;
            const avg = count > 0 ? approved.reduce((s, r) => s + (Number(r.rating) || 0), 0) / count : 0;
            product.rating = Number(avg.toFixed(2));
            product.ratingCount = reviews.length;
        } catch (e) {
            // ignore rating calc errors
        }
        await product.save();
        // Notify clients that product changed so listings (and any cached cards) refresh
        try {
            if (typeof io !== 'undefined' && io && typeof io.emit === 'function') io.emit('products:changed', { productId: product._id });
        } catch (e) {}
        return response.status(201).json({ message: 'Review added', error: false, success: true, review });
    } catch (error) {
        return response.status(500).json({ message: error.message || error, error: true, success: false });
    }
}

export async function updateReview(request, response) {
    try {
        const id = request.params.id;
        const rid = request.params.rid;
        if (!mongoose.Types.ObjectId.isValid(id)) return response.status(400).json({ message: 'Invalid product id', error: true, success: false });
        const product = await ProductModel.findById(id);
        if (!product) return response.status(404).json({ message: 'Product not found', error: true, success: false });
        const review = product.reviews.id(rid);
        if (!review) return response.status(404).json({ message: 'Review not found', error: true, success: false });
        const body = request.body || {};
        if (body.rating !== undefined) review.rating = parseFloat(body.rating) || review.rating;
        if (body.comment !== undefined) review.comment = body.comment;
        if (body.name !== undefined) review.name = body.name;
        if (body.avatar !== undefined) review.avatar = body.avatar;
        if (body.approved !== undefined) review.approved = Boolean(body.approved);
        if (body.helpful !== undefined) review.helpful = parseInt(body.helpful) || review.helpful;
        if (body.media !== undefined) {
            const incomingMedia = Array.isArray(body.media) ? body.media : (body.media ? [body.media] : []);
            if (Array.isArray(incomingMedia) && incomingMedia.some(m => m && typeof m.url === 'string' && m.url.startsWith('blob:'))) {
                return response.status(400).json({ message: 'Review media contains unsupported blob/object URLs. Please upload files using the uploadImages endpoint before submitting the review.', error: true, success: false });
            }
            review.media = incomingMedia;
        }
        // Recalculate rating and ratingCount after update
        try {
            const reviews = product.reviews || [];
            const approved = reviews.filter(r => r.approved !== false);
            const count = approved.length;
            const avg = count > 0 ? approved.reduce((s, r) => s + (Number(r.rating) || 0), 0) / count : 0;
            product.rating = Number(avg.toFixed(2));
            product.ratingCount = reviews.length;
        } catch (e) {}
        await product.save();
        // Notify clients that product changed so listings (and any cached cards) refresh
        try {
            if (typeof io !== 'undefined' && io && typeof io.emit === 'function') io.emit('products:changed', { productId: product._id });
        } catch (e) {}
        return response.status(200).json({ message: 'Review updated', error: false, success: true, review });
    } catch (error) {
        return response.status(500).json({ message: error.message || error, error: true, success: false });
    }
}

export async function deleteReview(request, response) {
    try {
        const id = request.params.id;
        const rid = request.params.rid;
        console.log('deleteReview: productId:', id, 'reviewId:', rid);
        if (!mongoose.Types.ObjectId.isValid(id)) return response.status(400).json({ message: 'Invalid product id', error: true, success: false });
        const product = await ProductModel.findById(id);
        if (!product) {
            console.log('deleteReview: product not found');
            return response.status(404).json({ message: 'Product not found', error: true, success: false });
        }
        const review = product.reviews.id(rid);
        if (!review) {
            console.log('deleteReview: review not found, reviews:', product.reviews.length);
            return response.status(404).json({ message: 'Review not found', error: true, success: false });
        }
        console.log('deleteReview: review found, userId:', review.userId);

        // Check if user is the review owner or an admin
        const userId = request.userId;
        if (!userId) {
            return response.status(401).json({ message: 'Authentication required', error: true, success: false });
        }
        const isAdmin = request.userRole === 'admin' || request.userRole === 'Product Manager' || request.isAdmin === true || request.userIsAdmin === true;
        if (!isAdmin && review.userId && String(review.userId) !== String(userId)) {
            return response.status(403).json({ message: 'Not authorized to delete this review', error: true, success: false });
        }

        console.log('deleteReview: about to remove review');
        review.deleteOne();
        console.log('deleteReview: about to save product');
        await product.save();
        console.log('deleteReview: product saved successfully');
        // Recalculate rating & ratingCount after deletion
        try {
            const reviews = product.reviews || [];
            const approved = reviews.filter(r => r.approved !== false);
            const count = approved.length;
            const avg = count > 0 ? approved.reduce((s, r) => s + (Number(r.rating) || 0), 0) / count : 0;
            product.rating = Number(avg.toFixed(2));
            product.ratingCount = reviews.length;
            await product.save();
        } catch (e) {
            // ignore
        }
        // Notify clients that product changed so listings (and any cached cards) refresh
        try {
            if (typeof io !== 'undefined' && io && typeof io.emit === 'function') io.emit('products:changed', { productId: product._id });
        } catch (e) {}
        return response.status(200).json({ message: 'Review deleted', error: false, success: true });
    } catch (error) {
        console.error('deleteReview error:', error);
        return response.status(500).json({ message: error.message || error, error: true, success: false });
    }
}

export async function exportReviews(request, response) {
    try {
        const id = request.params.id;
        if (!mongoose.Types.ObjectId.isValid(id)) return response.status(400).json({ message: 'Invalid product id', error: true, success: false });
        const product = await ProductModel.findById(id).lean();
        if (!product) return response.status(404).json({ message: 'Product not found', error: true, success: false });
        const reviews = product.reviews || [];
        // return as JSON payload (caller can save to file)
        return response.status(200).json({ message: 'Reviews export', error: false, success: true, reviews });
    } catch (error) {
        return response.status(500).json({ message: error.message || error, error: true, success: false });
    }
}

export async function importReviews(request, response) {
    try {
        const id = request.params.id;
        if (!mongoose.Types.ObjectId.isValid(id)) return response.status(400).json({ message: 'Invalid product id', error: true, success: false });
        const product = await ProductModel.findById(id);
        if (!product) return response.status(404).json({ message: 'Product not found', error: true, success: false });
        const body = request.body || {};
        const incoming = Array.isArray(body.reviews) ? body.reviews : (Array.isArray(body) ? body : []);
        const mode = (request.query.mode || request.body.mode || 'merge'); // merge or replace
        if (!Array.isArray(incoming) || incoming.length === 0) return response.status(400).json({ message: 'No reviews provided to import', error: true, success: false });
        if (mode === 'replace') {
            product.reviews = incoming.map(r => ({
                name: r.name || 'Anonymous', avatar: r.avatar || '', rating: r.rating || 0, comment: r.comment || '', date: r.date ? new Date(r.date) : new Date(), helpful: r.helpful || 0, media: Array.isArray(r.media) ? r.media.filter(m => !(m && typeof m.url === 'string' && m.url.startsWith('blob:'))) : (r.media ? (Array.isArray(r.media) ? r.media.filter(m => !(m && typeof m.url === 'string' && m.url.startsWith('blob:'))) : (typeof r.media === 'object' && r.media.url && typeof r.media.url === 'string' && r.media.url.startsWith('blob:') ? [] : [r.media])) : []), approved: r.approved === undefined ? true : Boolean(r.approved)
            }));
        } else {
            // merge: append incoming but avoid exact duplicates by comment+date
            const existing = product.reviews || [];
            const keySet = new Set(existing.map(e => `${e.comment}::${new Date(e.date).toISOString()}`));
            for (const r of incoming) {
                const key = `${r.comment || ''}::${r.date ? new Date(r.date).toISOString() : ''}`;
                if (!keySet.has(key)) {
                    const sanitizedMedia = Array.isArray(r.media) ? r.media.filter(m => !(m && typeof m.url === 'string' && m.url.startsWith('blob:'))) : (r.media ? (typeof r.media === 'object' && r.media.url && typeof r.media.url === 'string' && r.media.url.startsWith('blob:') ? [] : [r.media]) : []);
                    product.reviews.push({ name: r.name || 'Anonymous', avatar: r.avatar || '', rating: r.rating || 0, comment: r.comment || '', date: r.date ? new Date(r.date) : new Date(), helpful: r.helpful || 0, media: sanitizedMedia, approved: r.approved === undefined ? true : Boolean(r.approved) });
                    keySet.add(key);
                }
            }
        }
        await product.save();
        return response.status(200).json({ message: 'Reviews imported', error: false, success: true, count: product.reviews.length });
    } catch (error) {
        return response.status(500).json({ message: error.message || error, error: true, success: false });
    }
}

// Reports API: import reports from localStorage to server
export async function importReports(request, response) {
    try {
        const id = request.params.id;
        if (!mongoose.Types.ObjectId.isValid(id)) return response.status(400).json({ message: 'Invalid product id', error: true, success: false });
        const product = await ProductModel.findById(id);
        if (!product) return response.status(404).json({ message: 'Product not found', error: true, success: false });
        const body = request.body || {};
        const incoming = Array.isArray(body.reports) ? body.reports : (Array.isArray(body) ? body : []);
        const mode = (request.query.mode || request.body.mode || 'merge'); // merge or replace
        if (!Array.isArray(incoming) || incoming.length === 0) return response.status(400).json({ message: 'No reports provided to import', error: true, success: false });
        if (mode === 'replace') {
            product.reports = incoming.map(r => ({
                userId: r.userId,
                reason: r.reason || '',
                details: r.details || '',
                date: r.date ? new Date(r.date) : new Date(),
                target: r.target || { type: 'product' },
            }));
        } else {
            // merge: append incoming but avoid exact duplicates by reason+date+target.id
            const existing = product.reports || [];
            const keySet = new Set(existing.map(e => `${e.reason}::${new Date(e.date).toISOString()}::${e.target?.id || ''}`));
            for (const r of incoming) {
                const key = `${r.reason || ''}::${r.date ? new Date(r.date).toISOString() : ''}::${r.target?.id || ''}`;
                if (!keySet.has(key)) {
                    product.reports.push({
                        userId: r.userId,
                        reason: r.reason || '',
                        details: r.details || '',
                        date: r.date ? new Date(r.date) : new Date(),
                        target: r.target || { type: 'product' },
                    });
                    keySet.add(key);
                }
            }
        }
        await product.save();
        return response.status(200).json({ message: 'Reports imported', error: false, success: true, count: product.reports.length });
    } catch (error) {
        return response.status(500).json({ message: error.message || error, error: true, success: false });
    }
}

// Reports API: add/get/delete reports for content moderation
export async function getReports(request, response) {
    try {
        const id = request.params.id;
        if (!mongoose.Types.ObjectId.isValid(id)) return response.status(400).json({ message: 'Invalid product id', error: true, success: false });
        const product = await ProductModel.findById(id).lean();
        if (!product) return response.status(404).json({ message: 'Product not found', error: true, success: false });

        let reports = product.reports || [];
        const reviewId = request.query.reviewId;
        if (reviewId) {
            // Filter reports for specific review
            reports = reports.filter(report => report.target && String(report.target.id) === String(reviewId));
        }

        return response.status(200).json({ message: 'Reports fetched', error: false, success: true, reports });
    } catch (error) {
        return response.status(500).json({ message: error.message || error, error: true, success: false });
    }
}

export async function addReport(request, response) {
    try {
        const id = request.params.id;
        if (!mongoose.Types.ObjectId.isValid(id)) return response.status(400).json({ message: 'Invalid product id', error: true, success: false });
        const product = await ProductModel.findById(id);
        if (!product) return response.status(404).json({ message: 'Product not found', error: true, success: false });
        const body = request.body || {};

        const report = {
            userId: request.userId,
            reason: body.reason || '',
            details: body.details || '',
            date: body.date ? new Date(body.date) : new Date(),
            target: body.target || { type: 'product' }, // { type: 'product'|'review', id?: string, reviewer?: string, snippet?: string }
        };

        // Check if user is trying to report their own review
        if (report.target.type === 'review' && report.target.userId && String(report.target.userId) === String(request.userId)) {
            return response.status(400).json({
                message: "Sorry, you can't send a report on your own reviews.",
                error: true,
                success: false
            });
        }

        // Check if user has already reported this target
        product.reports = product.reports || [];
        const existingReport = product.reports.find(r =>
            r.userId && String(r.userId) === String(request.userId) &&
            r.target && r.target.type === report.target.type &&
            r.target.id === report.target.id
        );
        if (existingReport) {
            return response.status(400).json({
                message: 'You already sent a report and it will take time to process, Thank You.',
                error: true,
                success: false
            });
        }

        product.reports.unshift(report);
        await product.save();
        return response.status(201).json({ message: 'Report added', error: false, success: true, report });
    } catch (error) {
        return response.status(500).json({ message: error.message || error, error: true, success: false });
    }
}

export async function deleteReport(request, response) {
    try {
        const id = request.params.id;
        const rid = request.params.rid;
        if (!mongoose.Types.ObjectId.isValid(id)) return response.status(400).json({ message: 'Invalid product id', error: true, success: false });
        const product = await ProductModel.findById(id);
        if (!product) return response.status(404).json({ message: 'Product not found', error: true, success: false });
        const report = product.reports.id(rid);
        if (!report) return response.status(404).json({ message: 'Report not found', error: true, success: false });

        // Only admins should be able to delete reports
        const isAdmin = request.userRole === 'admin' || request.userRole === 'Product Manager' || request.isAdmin === true || request.userIsAdmin === true;
        if (!isAdmin) {
            return response.status(403).json({ message: 'Not authorized to delete reports', error: true, success: false });
        }

        report.deleteOne();
        await product.save();
        return response.status(200).json({ message: 'Report deleted', error: false, success: true });
    } catch (error) {
        return response.status(500).json({ message: error.message || error, error: true, success: false });
    }
}

export async function getTopProducts(request, response) {
    try {
        const limit = parseInt(request.query.limit) || 12;
        const includeInactive = request.query.includeInactive === 'true' || request.query.includeInactive === '1';
        const metric = (request.query.metric || 'units').toString().toLowerCase(); // 'orders' or 'units'

        const baseFilter = { isDeleted: { $ne: true } };
        if (!includeInactive) baseFilter.status = 'active';

        // If caller requested aggregation by orders/units, compute from orders collection
        if (metric === 'orders' || metric === 'units') {
            // Exclude cancelled orders by default
            const matchOrder = { orderStatus: { $ne: 'cancelled' } };
            // Aggregation steps:
            // 1) unwind items
            // 2) group by order+product to collapse multiple lines of same product in an order
            // 3) group by product to compute unitsSold and orderCount
            const pipeline = [
                { $match: matchOrder },
                { $unwind: '$items' },
                { $group: { _id: { orderId: '$_id', productId: '$items.productId' }, qtyPerOrder: { $sum: { $ifNull: ['$items.qty', 1] } } } },
                { $group: { _id: '$_id.productId', unitsSold: { $sum: '$qtyPerOrder' }, orderCount: { $sum: 1 } } },
                { $sort: metric === 'orders' ? { orderCount: -1, unitsSold: -1 } : { unitsSold: -1, orderCount: -1 } },
                { $limit: limit },
                // lookup product doc (productId stored as string in orders.items.productId)
                { $lookup: {
                    from: 'products',
                    let: { pid: '$_id' },
                    pipeline: [
                        { $match: { $expr: { $eq: [ { $toString: '$_id' }, '$$pid' ] } } },
                        { $project: { name:1, images:1, price:1, sales:1, rating:1, ratingCount:1, stock:1, sku:1, catId:1, isFeatured:1 } },
                        { $limit: 1 }
                    ],
                    as: 'product'
                } },
                { $unwind: { path: '$product', preserveNullAndEmptyArrays: true } },
                { $project: { productId: '$_id', unitsSold: 1, orderCount: 1, product: 1 } }
            ];

            const agg = await OrderModel.aggregate(pipeline).allowDiskUse(true).exec();
            // map into consistent response shape
            const mapped = agg.map((row) => {
                const p = row.product || {};
                return {
                    _id: p._id || row.productId,
                    name: p.name || '',
                    images: p.images || [],
                    price: p.price || 0,
                    sales: p.sales || 0,
                    rating: p.rating || 0,
                    ratingCount: p.ratingCount || 0,
                    stock: p.stock || 0,
                    sku: p.sku || '',
                    catId: p.catId || null,
                    isFeatured: p.isFeatured || false,
                    unitsSold: row.unitsSold || 0,
                    orderCount: row.orderCount || 0,
                };
            });
            return response.status(200).json({ message: 'Top products (aggregated) fetched', error: false, success: true, data: mapped });
        }

        // Default fallback: Sort by product.sales descending, then by rating as tiebreaker
        const products = await ProductModel.find(baseFilter)
            .sort({ sales: -1, rating: -1 })
            .limit(limit)
            .select('name images price sales rating ratingCount stock sku catName catId isFeatured')
            .populate({ path: 'catId', select: 'name _id' })
            .lean()
            .exec();

        return response.status(200).json({ message: 'Top products fetched', error: false, success: true, data: products });
    } catch (error) {
        return response.status(500).json({ message: error.message || error, error: true, success: false });
    }
}

export async function getCuratedTopProducts(request, response) {
    try {
        const limit = parseInt(request.query.limit) || 12;
        const includeInactive = request.query.includeInactive === 'true' || request.query.includeInactive === '1';
        const category = request.query.category; // Filter by category

        // Filter for curated (featured) products that the admin has published
        const baseFilter = { isDeleted: { $ne: true }, isFeatured: true };
        if (!includeInactive) baseFilter.status = 'active';

        // Add category filter if specified
        if (category && category !== 'All') {
            if (mongoose.Types.ObjectId.isValid(category)) {
                baseFilter.catId = new mongoose.Types.ObjectId(category);
            } else {
                // Match by category name (case-insensitive)
                baseFilter.catName = new RegExp(category, 'i');
            }
        }

        // Get only products that have been curated by admin (isFeatured: true)
        const products = await ProductModel.find(baseFilter)
        .select('name images price sales rating ratingCount stock sku catName catId isFeatured isBestSeller reviews')
        .populate({ path: 'catId', select: 'name _id' })
        .lean()
        .exec();

        // If no curated products, return empty array (instead of fallback to all products)
        if (!products || products.length === 0) {
            return response.status(200).json({
                message: 'No curated top products found',
                error: false,
                success: true,
                data: []
            });
        }

        // Compute rating from reviews for real-time accuracy (same as ProductListing)
        const productsWithComputedRating = products.map(p => {
            let computedRating = 0;
            let ratingCount = 0;
            if (Array.isArray(p.reviews) && p.reviews.length > 0) {
                const approved = p.reviews.filter(r => r.approved !== false);
                ratingCount = approved.length;
                const totalRating = approved.reduce((sum, r) => sum + (r.rating || 0), 0);
                computedRating = ratingCount > 0 ? totalRating / ratingCount : 0;
            }
            return {
                ...p,
                rating: computedRating,
                ratingCount: ratingCount
            };
        });

        const orderedProducts = productsWithComputedRating.slice(0, limit);

        return response.status(200).json({
            message: 'Curated top products fetched',
            error: false,
            success: true,
            data: orderedProducts
        });
    } catch (error) {
        return response.status(500).json({ message: error.message || error, error: true, success: false });
    }
}

export async function publishCuratedTopProducts(request, response) {
    try {
        const userId = request.userId;
        if (!userId) {
            return response.status(401).json({ message: 'Authentication required', error: true, success: false });
        }

        const { productIds } = request.body || {};
        if (!Array.isArray(productIds) || productIds.length === 0) {
            return response.status(400).json({ message: 'Product IDs array required', error: true, success: false });
        }

        // Validate that all product IDs exist
        const existingProducts = await ProductModel.find({
            _id: { $in: productIds },
            isDeleted: { $ne: true }
        }).select('_id name').lean();

        if (existingProducts.length !== productIds.length) {
            const existingIds = existingProducts.map(p => String(p._id));
            const invalidIds = productIds.filter(id => !existingIds.includes(String(id)));
            return response.status(400).json({
                message: `Some product IDs do not exist: ${invalidIds.join(', ')}`,
                error: true,
                success: false
            });
        }

        // In a real app, you'd store this in a database table/collection
        // For now, we'll mark the selected products as featured (isFeatured: true)
        // and clear the featured flag from others
        await ProductModel.updateMany(
            { isDeleted: { $ne: true } },
            { $set: { isFeatured: false } }
        );

        await ProductModel.updateMany(
            { _id: { $in: productIds }, isDeleted: { $ne: true } },
            { $set: { isFeatured: true, updatedBy: userId, dateUpdated: new Date() } }
        );

        console.log(`Admin ${userId} published curated top products:`, productIds);

        // Emit socket event to notify clients that curated products have changed
        try {
            if (typeof io !== 'undefined' && io) {
                io.emit('curated-products:updated', { productIds });
            }
        } catch (e) {
            console.warn('Failed to emit curated products update event', e && e.message ? e.message : e);
        }

        return response.status(200).json({
            message: 'Curated top products published successfully',
            error: false,
            success: true,
            count: productIds.length
        });
    } catch (error) {
        return response.status(500).json({ message: error.message || error, error: true, success: false });
    }
}
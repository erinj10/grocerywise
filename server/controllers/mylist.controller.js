import MyListModel from "../models/myList.model.js";
import mongoose from 'mongoose';

export const addToMyList = async (request, response) => {
    try {
        const userId = request.userId;
        // require at least a productId
        let { productId, productTitle, image, price, oldPrice, discount, description, quantity, rating } = request.body || {};

        if (!productId) {
            return response.status(400).json({ message: 'productId is required', error: true, success: false });
        }

    // normalize and apply safe defaults for required schema fields
    productId = String(productId);
    productTitle = (productTitle && String(productTitle).trim()) ? String(productTitle) : 'Untitled Product';
    // provide a small placeholder image URL if none provided to satisfy required constraint
    image = (image && String(image).trim()) ? String(image) : 'https://via.placeholder.com/400x300?text=No+Image';
        price = (typeof price !== 'undefined' && price !== null) ? Number(price) : 0;
        oldPrice = (typeof oldPrice !== 'undefined' && oldPrice !== null) ? Number(oldPrice) : price || 0;
        discount = (typeof discount !== 'undefined' && discount !== null) ? Number(discount) : 0;
    description = (description && String(description).trim()) ? String(description) : (productTitle || 'No description');
        quantity = Number.isFinite(Number(quantity)) ? Number(quantity) : 1;
        rating = Number.isFinite(Number(rating)) ? Number(rating) : 0;

    const existing = await MyListModel.findOne({ userId: String(userId), productId });
        if (existing) {
            return response.status(200).json({
                message: "Product already in My List",
                error: false,
                success: true,
                data: existing
            });
        }

        // Try to fetch product details from ProductModel to populate title/image/description/price
        let productDoc = null;
        try {
            const ProductModel = (await import('../models/product.model.js')).default;
            // productId may be an ObjectId string or SKU — try to find by _id first
            if (ProductModel && productId) {
                productDoc = await ProductModel.findOne({ _id: productId });
                if (!productDoc) {
                    // fallback: try by sku or name
                    productDoc = await ProductModel.findOne({ $or: [{ sku: productId }, { name: productId }] });
                }
            }
        } catch (e) {
            // ignore product lookup failures — we already have safe defaults
            productDoc = null;
        }

        // prefer actual product values when available
        const finalTitle = productDoc?.name || productTitle || 'Untitled Product';
        const finalImage = (productDoc?.images && productDoc.images.length) ? productDoc.images[0] : image;
        const finalDescription = productDoc?.description || description || finalTitle || 'No description';
        const finalPrice = (typeof productDoc?.price !== 'undefined') ? productDoc.price : price;
        const finalOldPrice = (typeof productDoc?.oldPrice !== 'undefined') ? productDoc.oldPrice : oldPrice;
        const finalDiscount = (typeof productDoc?.discount !== 'undefined') ? productDoc.discount : discount;

        const myList = new MyListModel({
            productId,
            userId: String(userId),
            productTitle: finalTitle,
            image: finalImage,
            price: finalPrice,
            oldPrice: finalOldPrice,
            discount: finalDiscount,
            description: finalDescription,
            quantity,
            rating
        });

        const save = await myList.save();

        return response.status(201).json({
            message: "Product added to My List successfully",
            error: false,
            success: true,
            data: save
        });

    } catch (error) {
        return response.status(500).json({ 
            message: error.message || error,
            error: true,
            success: false
         });
    }
}

export const getMyList = async (request, response) => {
    try {
        const userId = request.userId;
        const items = await MyListModel.find({ userId: String(userId) });
        return response.json({ data: items, message: 'My list fetched', error: false, success: true });
    } catch (error) {
        return response.status(500).json({ message: error.message || error, error: true, success: false });
    }
}

export const deleteFromMyList = async (request, response) => {
    try {
        const userId = request.userId;
        const id = request.body._id || request.body.id || request.query.id;
        if (!id) return response.status(400).json({ message: 'id is required', error: true, success: false });

                let removed = null;
                // if id looks like an ObjectId, try matching by _id first
                if (mongoose.Types.ObjectId.isValid(String(id))) {
                    removed = await MyListModel.findOneAndDelete({ _id: String(id), userId: String(userId) });
                }
                // fallback: treat id as productId and delete by productId
                if (!removed) {
                    removed = await MyListModel.findOneAndDelete({ productId: String(id), userId: String(userId) });
                }

                if (!removed) {
                    // Treat delete as idempotent: if the item is already gone, return success
                    if (process.env.NODE_ENV !== 'production') {
                        // Helpful debug log during development to trace unexpected missing deletes
                        console.debug(`[myList] delete: no matching item for id=${id} userId=${userId}`);
                    }
                    return response.status(200).json({ message: 'Item not found (treated as removed)', error: false, success: true, data: null });
                }

        return response.json({ message: 'Item removed', error: false, success: true, data: removed });
    } catch (error) {
        return response.status(500).json({ message: error.message || error, error: true, success: false });
    }
}
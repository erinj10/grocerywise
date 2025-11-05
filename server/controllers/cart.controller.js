import mongoose from 'mongoose';
import CartProductModel from '../models/cartproduct.model.js';
import UserModel from '../models/user.model.js';

export const addToCart = async (request, response) => {
    try {
        const userId = request.userId;
    const { productId } = request.body || {};

        if (!productId){
            return response.status(400).json({
                message: "Product ID is required",
                error: true,
                success: false
            });
        }

        const checkItemCart = await CartProductModel.findOne({
            productId : productId,
            userId : userId
        });

        if(checkItemCart){
            // Increment quantity instead of rejecting
            const updated = await CartProductModel.findOneAndUpdate(
                { _id: checkItemCart._id },
                { $inc: { quantity: 1 } },
                { new: true }
            ).populate('productId');
            return response.status(200).json({
                data: updated,
                message: "Product quantity increased",
                error: false,
                success: true
            });
        }

        const cartItem = new CartProductModel({
            quantity: 1,
            userId: userId,
            productId: productId,
            price: 0,
            // If your app doesn't have a separate Cart model yet, store the user's id
            // as cartId to satisfy the schema. Consider adding a proper Cart entity later.
            // Use the constructor form for ObjectId
            cartId: new mongoose.Types.ObjectId(userId)
        });

        const save = await cartItem.save();

        const updateCartUser = await UserModel.updateOne({_id : userId}, {
            // store the cartProduct id in the user's shopping_cart array
            $push: { shopping_cart: save._id }
        });

        return response.status(201).json({
            data: save,
            message: "Product added to cart successfully",
            error: false,
            success: true
        });

    } catch (error) {
        return response.status(500).json({ 
            message: error.message || error,
            error: true,
            success: false
         });
    }
}

export const getCartItems = async (request, response) => {
    try {
        const userId = request.userId;

        const cartItem = await CartProductModel.find({
            userId : userId
        }).populate('productId');

        return response.json({
            data: cartItem,
            message: "Cart items fetched successfully",
            error: false,
            success: true
        })

    } catch (error) {
        return response.status(500).json({ 
            message: error.message || error,
            error: true,
            success: false
         });
    }
}

export const updateCartItem = async (request, response) => {
    try {
        const userId = request.userId;
        // accept either body.cartItemId or body._Id or query.id
    const cartItemId = (request.body && (request.body.cartItemId || request.body._Id)) || request.query.id;
    const qty = (request.body && typeof request.body.qty !== 'undefined') ? request.body.qty : request.query.qty;

        if (!cartItemId || (typeof qty === 'undefined')){
            return response.status(400).json({
                message: "cartItemId (or _Id) and qty are required",
                error: true,
                success: false
            });
        }

        if (!mongoose.Types.ObjectId.isValid(cartItemId)){
            return response.status(400).json({
                message: "Invalid cartItemId",
                error: true,
                success: false
            });
        }

        const qtyNum = Number(qty);
        if (Number.isNaN(qtyNum) || qtyNum < 0){
            return response.status(400).json({
                message: "qty must be a non-negative number",
                error: true,
                success: false
            });
        }

        // If qty is 0, remove the cart item
        if (qtyNum === 0){
            const removed = await CartProductModel.findOneAndDelete({ _id: cartItemId, userId });
            if (!removed){
                return response.status(404).json({ message: 'Cart item not found', error: true, success: false });
            }

            // remove reference from user's shopping_cart
            await UserModel.updateOne({ _id: userId }, { $pull: { shopping_cart: removed._id } });

            return response.json({
                message: 'Cart item removed',
                error: false,
                success: true,
                data: removed
            });
        }

        // Otherwise update the quantity and return the updated document
        const updated = await CartProductModel.findOneAndUpdate(
            { _id: cartItemId, userId },
            { $set: { quantity: qtyNum } },
            { new: true }
        ).populate('productId');

        if (!updated){
            return response.status(404).json({ message: 'Cart item not found', error: true, success: false });
        }

        return response.json({
            message: 'Cart item updated successfully',
            error: false,
            success: true,
            data: updated
        });
    
    } catch (error) {
        return response.status(500).json({ 
            message: error.message || error,
            error: true,
            success: false
         });
    }
}

export const deleteCartItem = async (request, response) => {
    try {
        const userId = request.userId;
        // accept id as body._id, body.cartItemId or query.id
    const cartItemId = (request.body && (request.body._id || request.body.cartItemId)) || request.query.id || request.query.productId;

        if (!cartItemId) {
            return response.status(400).json({
                message: "Cart item ID is required",
                error: true,
                success: false
            });
        }

        // diagnostics
        try { console.debug('deleteCartItem: userId=', userId, 'receivedId=', cartItemId); } catch (e) {}


        // Robust strategy: find the CartProduct regardless of whether the incoming id is
        // a cartProduct _id or a productId (string or ObjectId). Then delete by the cartProduct _id.
        let removed = null;
        try {
            // Build an $or query that tries multiple matches
            const orClauses = [];
            // if incoming looks like an ObjectId, consider it as possible cartProduct _id
            if (mongoose.Types.ObjectId.isValid(String(cartItemId))) {
                orClauses.push({ _id: mongoose.Types.ObjectId(String(cartItemId)) });
                // also consider it as a productId ObjectId
                orClauses.push({ productId: mongoose.Types.ObjectId(String(cartItemId)) });
            } else {
                // otherwise try matching productId as stored string
                orClauses.push({ productId: String(cartItemId) });
            }

            console.debug('deleteCartItem: searching for cart product with orClauses=', orClauses, 'userId=', userId);
            const found = await CartProductModel.findOne({ userId, $or: orClauses });
            if (!found) {
                console.debug('deleteCartItem: no matching cart product found for id=', cartItemId);
            } else {
                console.debug('deleteCartItem: found cart product _id=', String(found._id), 'productId=', String(found.productId));
                // delete by the cart product _id we found (ensures we remove correct doc)
                removed = await CartProductModel.findOneAndDelete({ _id: found._id, userId });
                console.debug('deleteCartItem: removed=', !!removed);
            }
        } catch (e) {
            console.warn('deleteCartItem: error during robust delete search', e?.message || e);
            removed = null;
        }

        if (!removed) {
            return response.status(200).json({
                message: "Cart item not found or already deleted",
                error: false,
                success: true
            });
        }

        // remove reference from user's shopping_cart array (best-effort)
        try {
            let pullId = null;
            if (removed && (removed._id || removed.id)) {
                // prefer the returned document id
                pullId = String(removed._id || removed.id);
            } else if (mongoose.Types.ObjectId.isValid(String(cartItemId))) {
                // fallback: if the incoming id looked like a cartProduct id, use it
                pullId = String(cartItemId);
            }

            if (pullId) {
                console.debug('deleteCartItem: pulling id from user.shopping_cart=', pullId);
                // ensure we pass an ObjectId to the $pull
                await UserModel.updateOne({ _id: userId }, { $pull: { shopping_cart: mongoose.Types.ObjectId(pullId) } });
            } else {
                console.debug('deleteCartItem: no pullId available, skipping user.shopping_cart $pull');
            }
        } catch (e) {
            console.warn('deleteCartItem: failed to pull from user.shopping_cart', e?.message || e);
        }

        return response.json({
            message: "Cart item deleted successfully",
            error: false,
            success: true,
            data: removed
        });

    } catch (error) {
                // log full error (including stack) for debugging
                console.error('deleteCartItem error', error);
                const body = {
                        message: error.message || error,
                        error: true,
                        success: false
                };
                // in development, include the stack to help remote debugging
                if (process.env.NODE_ENV !== 'production' && error && error.stack) {
                    body.stack = error.stack;
                }
                return response.status(500).json(body);
    }
}

// Dev helper: return user's shopping_cart and cart product documents for debugging
export const debugCartStatus = async (request, response) => {
    try {
        const userId = request.userId;
        // load the user and populate shopping_cart
        const user = await UserModel.findById(userId).populate({ path: 'shopping_cart', populate: { path: 'productId' } });
        const cartProducts = await CartProductModel.find({ userId }).populate('productId');

        return response.json({
            message: 'Debug cart status',
            error: false,
            success: true,
            data: {
                shopping_cart_ids: (user && user.shopping_cart) ? user.shopping_cart.map((s) => (s && s._id) ? String(s._id) : null) : [],
                shopping_cart_docs: (user && user.shopping_cart) ? user.shopping_cart : [],
                cartProducts: cartProducts || []
            }
        });
    } catch (err) {
        console.error('debugCartStatus error', err);
        return response.status(500).json({ message: err.message || err, error: true, success: false });
    }
}
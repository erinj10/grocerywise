import { Router } from 'express';
import auth from '../middlewares/auth.js';
import { addToCart, deleteCartItem, getCartItems, updateCartItem, debugCartStatus } from '../controllers/cart.controller.js';

const cartRouter = Router();

cartRouter.post('/add', auth, addToCart);
cartRouter.get('/get', auth, getCartItems);
cartRouter.put('/update-qty', auth, updateCartItem);
cartRouter.delete('/delete-cart-item', auth, deleteCartItem);
// Dev-only: inspect current user's shopping_cart and cart product docs
cartRouter.get('/debug-cart', auth, debugCartStatus);

export default cartRouter;
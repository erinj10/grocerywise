import express from 'express';
import { getOrdersForUser, getOrderById, createOrderForUser, cancelOrderByUser } from '../controllers/order.controller.js';
import auth from '../middlewares/auth.js';

const router = express.Router();

// POST /api/orders - create an order (authenticated)
router.post('/', auth, createOrderForUser);

// GET /api/orders - list orders for the authenticated user
router.get('/', auth, getOrdersForUser);

// GET /api/orders/:id - order details
router.get('/:id', auth, getOrderById);

// PATCH /api/orders/:id/cancel - user cancels own order (when allowed)
router.patch('/:id/cancel', auth, cancelOrderByUser);

export default router;

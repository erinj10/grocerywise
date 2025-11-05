import express from 'express';
import { createOrder, captureOrder } from '../controllers/paypal.controller.js';
import auth from '../middlewares/auth.js';

const router = express.Router();

// POST /api/paypal/create-order
router.post('/create-order', createOrder);

// POST /api/paypal/capture-order
// Require authentication for capture so we can associate the saved order with the user
router.post('/capture-order', auth, captureOrder);

export default router;

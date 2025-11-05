import express from 'express';
import auth from '../middlewares/auth.js';
import { listOrdersAdmin, updateOrderByAdmin } from '../controllers/admin.order.controller.js';

const router = express.Router();

// All admin endpoints require auth + role check inside controller
router.get('/', auth, listOrdersAdmin);
router.patch('/:id', auth, updateOrderByAdmin);

export default router;

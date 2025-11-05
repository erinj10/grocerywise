import { Router } from 'express';
import auth from '../middlewares/auth.js';
import { listCustomers, getCustomerById, updateCustomerById, deleteCustomerById } from '../controllers/admin.customers.controller.js';

const router = Router();

// All routes require auth; controller checks userRole
router.get('/', auth, listCustomers);
router.get('/:id', auth, getCustomerById);
router.put('/:id', auth, updateCustomerById);
router.delete('/:id', auth, deleteCustomerById);

export default router;

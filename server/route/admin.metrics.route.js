import express from 'express';
import auth from '../middlewares/auth.js';
import { getAdminMetrics, getMetricsTimeseries } from '../controllers/admin.metrics.controller.js';

const router = express.Router();

// Protect metrics endpoint with auth middleware so req.userRole is populated
router.get('/', auth, getAdminMetrics);
router.get('/timeseries', auth, getMetricsTimeseries);

export default router;

import { Router } from 'express';
import auth from '../middlewares/auth.js';
import upload from '../middlewares/multer.js';
import { createProduct, getProducts, getProductsByCatId, getProductsBySubCatId, getProductsByCatName, uploadImages, getProductsByPrice, getProductsByRating, getProductsCount, getFeaturedProducts, getTopProducts, getCuratedTopProducts, publishCuratedTopProducts, deleteProduct, getSingleProduct, removeImageFromCloudinary, updateProduct, getReviews, addReview, updateReview, deleteReview, exportReviews, importReviews, getReports, addReport, importReports, deleteReport } from '../controllers/product.controller.js';

const productRouter = Router();

productRouter.post('/uploadImages', auth, upload.array('images'), uploadImages);
productRouter.post('/create', auth, upload.array('images'), createProduct);
productRouter.get('/getProducts', getProducts);
productRouter.get('/getProductsByCatId/:id', getProductsByCatId);
productRouter.get('/getProductsBySubCatId/:id', getProductsBySubCatId);
productRouter.get('/getProductsByCatName', getProductsByCatName);
productRouter.get('/getProductsByPrice', getProductsByPrice);
productRouter.get('/getProductsByRating', getProductsByRating);
productRouter.get('/getProductsCount', getProductsCount);
productRouter.get('/getFeaturedProducts', getFeaturedProducts);
// Return top products by sales (public). Query: ?limit=12&includeInactive=1
// Top products should be admin-only (canonical sales data)
productRouter.get('/top', auth, getTopProducts);
productRouter.get('/curatedTop', getCuratedTopProducts);
productRouter.post('/publishCuratedTop', auth, publishCuratedTopProducts);
productRouter.delete('/:id', auth, deleteProduct);
// Public product detail endpoint (no auth required) so storefront can fetch product info
productRouter.get('/:id', getSingleProduct);
// Reviews
productRouter.get('/:id/reviews', getReviews);
productRouter.post('/:id/reviews', addReview);
productRouter.put('/:id/reviews/:rid', auth, updateReview);
productRouter.delete('/:id/reviews/:rid', auth, deleteReview);
productRouter.get('/:id/reviews/export', auth, exportReviews);
productRouter.post('/:id/reviews/import', auth, importReviews);
// Reports
productRouter.get('/:id/reports', auth, getReports);
productRouter.post('/:id/reports', auth, addReport);
productRouter.post('/:id/reports/import', auth, importReports);
productRouter.delete('/:id/reports/:rid', auth, deleteReport);
productRouter.delete('/deleteImage',auth, removeImageFromCloudinary);
productRouter.put('/updateProduct/:id',auth, upload.array('images'), updateProduct);

export default productRouter;
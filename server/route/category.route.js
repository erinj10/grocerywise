import { Router } from 'express';
import auth from '../middlewares/auth.js';
import upload from '../middlewares/multer.js';
import { uploadImages, createCategory, getCategories, getCategoriesCount, getSubCategoriesCount, getCategory, deleteCategory, updatedCategory } from '../controllers/category.controller.js';
import { removeImageFromCloudinary } from '../controllers/user.controller.js';

const categoryRouter = Router();
categoryRouter.post('/create', auth, upload.array('images'), createCategory);
categoryRouter.post('/uploadImages', auth, upload.array('images'), uploadImages);
categoryRouter.get('/', getCategories);
categoryRouter.get('/get/count', getCategoriesCount);
categoryRouter.get('/get/count/subCat', getSubCategoriesCount);
categoryRouter.get('/:id', getCategory);
categoryRouter.delete('/deleteImage',auth, removeImageFromCloudinary);
categoryRouter.delete('/:id',auth, deleteCategory);
categoryRouter.put('/:id', auth, upload.array('images'), updatedCategory);

export default categoryRouter;
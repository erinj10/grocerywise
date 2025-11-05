import express from 'express';
import { getBanners, createBanner, updateBanner, deleteBanner } from '../controllers/banner.controller.js';
import upload from '../middlewares/multer.js';
import auth from '../middlewares/auth.js';

const bannerRouter = express.Router();

// public GET list
bannerRouter.get('/', getBanners);

// protected routes for admins/users
bannerRouter.post('/', auth, upload.array('image'), createBanner);
bannerRouter.put('/:id', auth, upload.array('image'), updateBanner);
bannerRouter.delete('/:id', auth, deleteBanner);

export default bannerRouter;

import { Router } from 'express';
import { forgotPasswordController, loginUserController, logoutController, registerUserController, removeImageFromCloudinary, resetPassword, updateUserDetails, userAvatarController, userBannerController, userDetails, verifyEmailController, verifyForgotPasswordOtp, resendVerificationController, debugRequestController, checkCurrentPassword, authWithGoogle, getDashboardData, updateDashboardData } from '../controllers/user.controller.js';
import { verifyResetLinkController } from '../controllers/user.controller.js';
import auth from '../middlewares/auth.js';
import upload from '../middlewares/multer.js';
import { rateLimiter } from '../middlewares/rateLimiter.js';

const userRouter = Router();
userRouter.post('/register', registerUserController);
userRouter.post('/verifyEmail', verifyEmailController);
// limit resend to 5 per hour per IP
userRouter.post('/resend-verification', rateLimiter('resend', { windowMs: 60 * 60 * 1000, max: 5 }), resendVerificationController);
// limit login to 10 attempts per 15 minutes per IP
userRouter.post('/login', rateLimiter('login', { windowMs: 15 * 60 * 1000, max: 10 }), loginUserController);
// Google sign-in (frontend posts idToken obtained from Google/Firebase)
userRouter.post('/google', authWithGoogle);
userRouter.get('/logout',auth, logoutController);
// debug endpoint to inspect request cookies/headers (dev-only)
userRouter.get('/debug-request', debugRequestController);
userRouter.put('/user-avatar',auth,upload.array('avatar'), userAvatarController);
userRouter.put('/user-banner',auth,upload.array('banner'), userBannerController);
userRouter.delete('/deleteImage',auth, removeImageFromCloudinary);
// limit forgot-password to 5 per hour per IP
userRouter.post('/forgot-password', rateLimiter('forgot', { windowMs: 60 * 60 * 1000, max: 5 }), forgotPasswordController);
userRouter.post('/check-current-password', auth, checkCurrentPassword);
userRouter.post('/verify-forgot-password-otp', verifyForgotPasswordOtp);
userRouter.get('/verify-reset-link', verifyResetLinkController);
userRouter.put('/reset-password', resetPassword);
userRouter.put('/:id',auth, updateUserDetails);
userRouter.get('/user-details',auth, userDetails);
userRouter.get('/dashboard', auth, getDashboardData);
userRouter.put('/dashboard', auth, updateDashboardData);


export default userRouter;
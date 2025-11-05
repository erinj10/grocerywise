import UserModel from '../models/user.model.js';
import bcryptjs from 'bcryptjs';
import jwt from 'jsonwebtoken';
import sendEmailFun from '../config/sendEmail.js';
import { VerificationEmail, PasswordResetEmail, PasswordResetAccountEmail, PasswordChangedEmail } from '../utils/verifyEmailTemplate.js';
import generatedAccessToken from '../utils/generatedAccessToken.js';
import generatedRefreshToken from '../utils/generatedRefreshToken.js';
import { v2 as cloudinary } from 'cloudinary';
import fs from 'fs';
import AuditModel from '../models/audit.model.js';

cloudinary.config({
    cloud_name: process.env.cloudinary_Config_Cloud_Name,
    api_key: process.env.cloudinary_Config_api_key,
    api_secret: process.env.cloudinary_Config_api_secret,
    secure: true
});


export async function registerUserController(request, response) {
    try {
    let user;
    const { name, email, password, phone, agree, dob, role } = request.body;
        // require explicit acceptance of terms
        if (!agree) {
            return response.status(400).json({ message: 'You must accept the terms and conditions', error: true, success: false });
        }
        if (!name || !email || !password) {
            return response.status(400).json({ message: "Please provide all required fields",
                error: true,
                success: false
                })
        }

        // derive firstName and lastName from name (supporting single-name fallback)
        const nameParts = name.trim().split(/\s+/);
    const firstName = nameParts[0] || '';
    // if only one name part is provided, use it for both first and last to satisfy required fields
    const lastName = nameParts.length > 1 ? nameParts.slice(1).join(' ') : firstName;

        // generate a username: try using the part before @ in email, or slugified name, ensure uniqueness later
        const emailPrefix = email.split('@')[0];
        let usernameCandidate = emailPrefix.toLowerCase().replace(/[^a-z0-9_.-]/g, '');
        if (!usernameCandidate) {
            usernameCandidate = (firstName + lastName).toLowerCase().replace(/\s+/g, '.').replace(/[^a-z0-9_.-]/g, '');
        }
        user = await UserModel.findOne({ email:email });
        if (user) { 
            return response.json({ message: "User already exists with this email",
                error: true,
                success: false
                })
        }

         const verifyCode = Math.floor(100000 + Math.random() * 900000).toString();

        const salt = await bcryptjs.genSalt(10);
        const hashedPassword = await bcryptjs.hash(password, salt);
       
    // ensure username is unique; if taken, append a short random suffix
    let username = usernameCandidate;
    let existing = await UserModel.findOne({ username });
    if (existing) {
        username = `${username}-${Math.floor(1000 + Math.random() * 9000)}`;
    }

    // basic phone validation: allow empty, but if provided must be exactly 11 digits (numbers only)
    let phoneVal = '';
    if (phone) {
        const phoneStr = String(phone).trim();
        const digits = phoneStr.replace(/[^0-9]/g, '');
        if (!/^[0-9]{11}$/.test(digits)) {
            return response.status(400).json({ message: 'Phone must be 11 digits (numbers only)', error: true, success: false });
        }
        phoneVal = digits;
    }

    // parse date of birth if provided and valid
    let dobVal = null;
    if (dob) {
        try {
            const d = (dob instanceof Date) ? dob : new Date(dob);
            if (!isNaN(d.getTime())) {
                // do not accept future dates
                if (d.getTime() <= Date.now()) dobVal = d;
            }
        } catch (e) {
            // ignore invalid date
        }
    }

    // Determine role: only accept 'admin' explicitly from trusted clients (admin UI)
    const roleVal = (String(role || '').toLowerCase() === 'admin') ? 'admin' : 'user';

    user = new UserModel({ username, firstName, lastName, name, email: email, password: hashedPassword, phone: phoneVal, dateofBirth: dobVal, otp: verifyCode, otpExpiry: Date.now() + 3600000, status: 'Inactive', role: roleVal });
        await user.save();
        
        const verifyEmail = await sendEmailFun({
            sendTo : email,
            subject : "Verify your email",
            text : '',
            html : VerificationEmail(name, verifyCode, email)
        });
        if (!verifyEmail) {
            console.warn(`registerUserController: verification email failed to send to ${email}`);
        }

        const token = jwt.sign({ id: user._id, email: user.email, role: user.role }, process.env.JSON_WEB_TOKEN_SECRET_KEY
        );

    return response.status(200).json({ success: true, error: false, message: "User registered successfully, please verify your email", token: token, emailSent: !!verifyEmail
    });
    } catch (error) {
        return response.status(500).json({ 
            message: error.message || error,
            error: true,
            success: false 
        
        })
    }
}

export async function verifyEmailController(request, response) {
  try {
        const { email, otp } = request.body;

        if (!otp) return response.status(400).json({ success: false, error: true, message: 'OTP is required' });

        let user = null;
        if (email) {
            user = await UserModel.findOne({ email: email });
            if (!user) return response.status(400).json({ success: false, message: 'User not found', error: true });
        } else {
            // allow OTP-only verification: find user with this otp (and not yet expired)
            const now = Date.now();
            const candidates = await UserModel.find({ otp: String(otp).trim() });
            if (!candidates || candidates.length === 0) {
                return response.status(400).json({ success: false, message: 'Invalid OTP code', error: true });
            }
            // prefer candidate with non-expired otp
            const valid = candidates.find((c) => {
                const expiry = c.otpExpiry;
                if (!expiry) return false;
                const expiryMs = (expiry && expiry.getTime) ? expiry.getTime() : Number(expiry);
                return expiryMs > now;
            });
            if (!valid) {
                return response.status(400).json({ success: false, message: 'OTP code has expired', error: true });
            }
            user = valid;
        }

        const isCodeValid = String(user.otp) === String(otp).trim();
        const otpExpiryVal = user.otpExpiry;
        const otpExpiryMs = (otpExpiryVal && otpExpiryVal.getTime) ? otpExpiryVal.getTime() : Number(otpExpiryVal || 0);
        const isCodeExpired = otpExpiryMs && otpExpiryMs <= Date.now();

        if (isCodeValid && !isCodeExpired) {
            user.verify_email = true;
            user.otp = null;
            user.otpExpiry = null;
            await user.save();
            return response.status(200).json({ success: true, message: 'Email verified successfully', error: false });
        }
        if (!isCodeValid) return response.status(400).json({ success: false, message: 'Invalid OTP code', error: true });
        if (isCodeExpired) return response.status(400).json({ success: false, message: 'OTP code has expired', error: true });

  } catch (error) {
    return response.status(500).json({
        message: error.message || error,
        error: true,
        success: false
    })
  }
}

import { OAuth2Client } from 'google-auth-library';
import admin from 'firebase-admin';

export async function authWithGoogle(request, response) {
    try {
        const { idToken } = request.body || {};
        if (!idToken) return response.status(400).json({ success: false, error: true, message: 'idToken is required' });

            // Support one or more allowed Google OAuth client IDs (comma-separated in env)
        // Prefer an explicit comma-separated list (GOOGLE_CLIENT_IDS), fall back to single GOOGLE_CLIENT_ID
        const clientIdsEnv = process.env.GOOGLE_CLIENT_IDS || process.env.GOOGLE_CLIENT_ID || '';
            const allowedClientIds = clientIdsEnv.split(',').map(s => s.trim()).filter(Boolean);
            if (!allowedClientIds.length) {
                console.warn('authWithGoogle: GOOGLE_CLIENT_ID(S) is not set');
                return response.status(500).json({ success: false, error: true, message: 'Server not configured for Google sign-in' });
            }
            const client = new OAuth2Client();
        let payload = null;
        let verifiedWith = null; // 'google' or 'firebase'

        // First try verifying as Google OAuth ID token
        try {
                // Pass allowed client IDs as audience (google-auth-library accepts string or array)
                const ticket = await client.verifyIdToken({ idToken, audience: allowedClientIds });
            payload = ticket.getPayload();
            verifiedWith = 'google';
        } catch (err) {
            console.warn('authWithGoogle: google verifyIdToken failed', err?.message || err);
            // For debugging, attempt to decode and log aud/iss
            try { const decoded = jwt.decode(idToken); console.warn('authWithGoogle: decoded idToken payload (google verify failed):', decoded); } catch (e) { /* ignore */ }
            // If google verification fails, attempt Firebase ID token verification using firebase-admin
            try {
                // Initialize firebase-admin ONLY if explicit credentials are provided.
                // Prefer FIREBASE_SERVICE_ACCOUNT (raw JSON or base64) or a path in GOOGLE_APPLICATION_CREDENTIALS.
                const svc = process.env.FIREBASE_SERVICE_ACCOUNT || process.env.FIREBASE_SERVICE_ACCOUNT_B64 || null;
                const appCredPath = process.env.GOOGLE_APPLICATION_CREDENTIALS || null;
                if (!admin.apps || admin.apps.length === 0) {
                    let initialized = false;
                    if (svc) {
                        let serviceAccount = null;
                        try {
                            // try raw JSON first
                            serviceAccount = JSON.parse(svc);
                        } catch (e) {
                            try { serviceAccount = JSON.parse(Buffer.from(svc, 'base64').toString('utf8')); } catch (e2) { serviceAccount = null; }
                        }
                        if (serviceAccount) {
                            admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
                            initialized = true;
                        }
                    }
                    if (!initialized && appCredPath) {
                        try {
                            // eslint-disable-next-line global-require, import/no-dynamic-require
                            const sa = require(appCredPath);
                            admin.initializeApp({ credential: admin.credential.cert(sa) });
                            initialized = true;
                        } catch (e) {
                            console.warn('authWithGoogle: failed to init firebase-admin from GOOGLE_APPLICATION_CREDENTIALS', e?.message || e);
                        }
                    }
                    if (!initialized) {
                        console.warn('authWithGoogle: firebase-admin not initialized because no service account provided; skipping firebase token verification');
                        throw new Error('no-firebase-credentials');
                    }
                }

                // verify as Firebase ID token
                const decoded = await admin.auth().verifyIdToken(idToken);
                // decoded is a Firebase decoded token; normalize fields into payload
                payload = {
                    email: decoded.email,
                    name: decoded.name || null,
                    picture: decoded.picture || null,
                    aud: decoded.aud || null,
                    iss: decoded.iss || null,
                    sub: decoded.sub || decoded.uid || null,
                };
                verifiedWith = 'firebase';

                // if displayName/photoURL not in token, try fetching user record
                if ((!payload.name || !payload.picture) && decoded.uid) {
                    try {
                        const userRec = await admin.auth().getUser(decoded.uid);
                        if (!payload.name) payload.name = userRec.displayName || '';
                        if (!payload.picture) payload.picture = userRec.photoURL || '';
                    } catch (e) {
                        console.warn('authWithGoogle: failed to fetch user record from firebase-admin', e?.message || e);
                    }
                }
            } catch (fbErr) {
                if ((fbErr && fbErr.message === 'no-firebase-credentials') || (fbErr && fbErr.code === 'no-firebase-credentials')) {
                    console.warn('authWithGoogle: skipping firebase verification because no credentials were provided');
                } else {
                    console.warn('authWithGoogle: firebase-admin verifyIdToken failed', fbErr?.message || fbErr);
                }
                try { const decoded = jwt.decode(idToken); console.warn('authWithGoogle: decoded idToken payload (both verifications failed):', decoded); } catch (e) { }
                return response.status(401).json({ success: false, error: true, message: 'Invalid Google ID token' });
            }
        }
    const email = payload?.email;
    const name = payload?.name || '';
    const avatar = payload?.picture || '';

        if (!email) return response.status(400).json({ success: false, error: true, message: 'Google token did not contain email' });

        // find existing user
        let user = await UserModel.findOne({ email: email });

        if (!user) {
            // create a random password hash so required schema passes
            const randomPwd = Math.random().toString(36).slice(2, 12) + Math.random().toString(36).slice(2, 6);
            const salt = await bcryptjs.genSalt(10);
            const hashedPassword = await bcryptjs.hash(randomPwd, salt);

            // derive first/last names — if Google payload doesn't include a display name, fall back to sane defaults
            let firstName = '';
            let lastName = '';
            const rawName = String(name || '').trim();
            if (rawName) {
                const nameParts = rawName.split(/\s+/);
                firstName = nameParts[0] || '';
                lastName = nameParts.length > 1 ? nameParts.slice(1).join(' ') : firstName;
            } else {
                // fallback: derive from email prefix (before @), splitting on common separators
                const emailPrefix = String(email || '').split('@')[0] || `user${Date.now()}`;
                const parts = emailPrefix.replace(/[^a-zA-Z0-9._-]/g, ' ').split(/[\s._-]+/).filter(Boolean);
                firstName = parts[0] || emailPrefix.slice(0, 8) || `user${Date.now()}`;
                lastName = parts.length > 1 ? parts.slice(1).join(' ') : firstName;
            }

            // generate username candidate
            let usernameCandidate = (email.split('@')[0] || '').toLowerCase().replace(/[^a-z0-9_.-]/g, '');
            if (!usernameCandidate) usernameCandidate = `${firstName}.${lastName}`.toLowerCase().replace(/[^a-z0-9_.-]/g, '') || `user${Date.now()}`;
            let username = usernameCandidate;
            let existing = await UserModel.findOne({ username });
            if (existing) username = `${username}-${Math.floor(1000 + Math.random() * 9000)}`;

            user = new UserModel({
                username,
                firstName,
                lastName,
                name: name,
                email,
                password: hashedPassword,
                avatar,
                phone: '',
                verify_email: true,
                signUpWithGoogle: true,
                status: 'Active',
            });
            await user.save();
        } else {
            // existing user: if not marked as Google signup, mark it but do not overwrite password
            if (!user.signUpWithGoogle) {
                user.signUpWithGoogle = true;
                user.verify_email = true;
            }
            // update avatar/name if missing
            if (!user.avatar && avatar) user.avatar = avatar;
            if ((!user.name || user.name.trim() === '') && name) user.name = name;
            user.last_login = new Date();
            await user.save();
        }

    const accesstoken = await generatedAccessToken(user);
        const refreshToken = await generatedRefreshToken(user._id);

        await UserModel.findByIdAndUpdate(user._id, { access_token: accesstoken, last_login: new Date() });

        const cookiesOption = {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: process.env.NODE_ENV === 'production' ? 'None' : 'Lax',
        };

        response.cookie('accessToken', accesstoken, cookiesOption);
        response.cookie('refreshToken', refreshToken, cookiesOption);

        const safeUser = await UserModel.findById(user._id).select('-password -refresh_token -otp -otpExpiry');

        return response.json({ message: 'Google authentication successful', success: true, error: false, data: { accesstoken, refreshToken, user: safeUser } });
    } catch (error) {
        console.error('authWithGoogle error', error?.message || error);
        return response.status(500).json({ message: error.message || error, error: true, success: false });
    }
}
export async function loginUserController(request, response) {
    try {
        const {email, password, adminPortal} = request.body;

    const user = await UserModel.findOne({ email:email});
    // if user not found, return early before accessing user.status
    if (!user) {
        return response.status(400).json({
            message: "User not found",
            error: true,
            success: false
        });
    }

    // Only block login for explicitly blocked statuses. Treat 'Inactive' as "not currently logged in" but allow login.
    if (user.status === "Suspended" || user.status === "Deleted") {
        return response.status(400).json({
            message: "Contact Admin, Your account is " + user.status,
            error: true,
            success: false
        });
    }

    // If this login attempt is coming from the admin portal, ensure the user has an admin role
    if (adminPortal && String(user.role || '').toLowerCase() !== 'admin') {
        return response.status(403).json({
            message: 'Access denied: admin only',
            error: true,
            success: false
        });
    }

    if (user.verify_email !== true) {
        return response.status(400).json({
            message: "Please verify your email before logging in",
            error: true,
            success: false
        });
    }

    const checkPassword = await bcryptjs.compare(password, user.password);

    if(!checkPassword){
        response.status(400).json({
            message:"Invalid credentials",
            error:true,
            success:false
        })
    }

    const accesstoken = await generatedAccessToken(user)
    const refreshToken = await generatedRefreshToken(user._id)

    // persist access token and last login time to the user document
    const updateUser = await UserModel.findByIdAndUpdate(user?._id, {
        access_token: accesstoken,
        last_login: new Date(),
        status: 'Active',
    })

    const cookiesOption = {
        httpOnly: true,
        // only mark cookies secure when in production (HTTPS). For local development over HTTP we must set secure: false
        secure: process.env.NODE_ENV === 'production',
        // SameSite None requires secure; use 'None' in production, 'Lax' locally so cookies are sent from the browser
        sameSite: process.env.NODE_ENV === 'production' ? 'None' : 'Lax',
    }
    response.cookie('accessToken', accesstoken, cookiesOption);
    response.cookie('refreshToken', refreshToken, cookiesOption);
    // also return basic user info (excluding sensitive fields)
    const safeUser = await UserModel.findById(user._id).select('-password -refresh_token -otp -otpExpiry');
    // ensure a display name exists
    if (safeUser && !safeUser.name) {
        const fn = safeUser.firstName || '';
        const ln = safeUser.lastName || '';
        safeUser.name = (fn || ln) ? `${fn} ${ln}`.trim() : (safeUser.email ? safeUser.email.split('@')[0] : '');
    }
    return response.json({
        message: "Login successful",
        error: false,
        success: true,
        data: {
            accesstoken,
            refreshToken,
            user: safeUser,
        },
    });
    } catch (error) {
        return response.status(500).json({
            message: error.message || error,
            error: true,
            success: false
        })   
    }

}

export async function logoutController(request, response) {
    try {
        // prefer authenticated userid set by auth middleware
        let userid = request.userId;

        // allow explicit _id as a query or body param (useful for clients that send it)
        if (!userid) {
            userid = request.query?.id || request.query?._id || request.body?.id || request.body?._id || null;
        }

        // fallback: try to decode access token directly if auth middleware didn't run or no id provided
        if (!userid) {
            try {
                const token = request.cookies?.accessToken || (request.headers?.authorization || '').split(' ')[1] || null;
                if (token) {
                    const payload = jwt.verify(token, process.env.SECRET_KEY_ACCESS_TOKEN);
                    if (payload && payload.id) userid = payload.id;
                }
            } catch (err) {
                // ignore token decode errors here; we'll proceed without userid
                if (process.env.NODE_ENV !== 'production') console.debug('logout fallback token decode failed', err?.message || err);
            }
        }

        const cookiesOption = {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: process.env.NODE_ENV === 'production' ? 'None' : 'Lax',
        };

        response.clearCookie('accessToken', cookiesOption);
        response.clearCookie('refreshToken', cookiesOption);

        let updatedUser = null;
        if (userid) {
            // update the user by their _id and return the updated doc (without sensitive fields)
            updatedUser = await UserModel.findByIdAndUpdate(
                userid,
                {
                    refresh_token: "",
                    status: 'Inactive',
                    last_logout: new Date(),
                },
                { new: true }
            ).select('-password -refresh_token -otp -otpExpiry');
        } else {
            // no userid available — nothing to update in DB
            if (process.env.NODE_ENV !== 'production') console.debug('logoutController: no userid available to update status');
        }

        return response.json({
            message: "Logout successful",
            error: false,
            success: true,
            data: {
                user: updatedUser || null,
            }
        });
    } catch (error) {
        return response.status(500).json({
            message: error.message || error,
            error: true,
            success: false
        })
    }
}


export async function userAvatarController(request, response) {
    try {
        // collect uploaded images for this request only
        const imagesArr = [];

        const userId = request.userId; // set by auth middleware
        const files = request.files;

        // find user by id (email variable was undefined previously)
        const user = await UserModel.findById(userId);
        if (!user) {
            return response.status(500).json({
                message: "User not found",
                error: true,
                success: false,
            });
        }
            // If user already has an avatar hosted on Cloudinary, remove it first
            try {
                if (user.avatar && typeof user.avatar === 'string' && user.avatar.includes('res.cloudinary.com')) {
                    // extract public id (filename without extension) from URL
                    const parts = user.avatar.split('/');
                    const fileWithExt = parts[parts.length - 1];
                    const publicId = fileWithExt.split('.')[0];
                    if (publicId) {
                        await cloudinary.uploader.destroy(publicId);
                    }
                }
            } catch (err) {
                // log and continue — failure to remove old image shouldn't block upload
                console.warn('Failed to delete previous avatar from Cloudinary', err?.message || err);
            }
        const options = {
            use_filename: true,
            unique_filename: false,
            overwrite: true,
        };

        for (let i = 0; i < files?.length; i++) {
            // use promise-based upload
            const result = await cloudinary.uploader.upload(files[i].path, options);
            if (result && result.secure_url) {
                imagesArr.push(result.secure_url);
            }

            // remove temp file if it exists
            try {
                if (files[i].path && fs.existsSync(files[i].path)) {
                    fs.unlinkSync(files[i].path);
                }
            } catch (e) {
                // ignore unlink errors
            }
        }

        if (imagesArr.length > 0) {
            user.avatar = imagesArr[0];
            await user.save();
        }

        return response.status(200).json({ id: userId, avatar: imagesArr[0] || null });
    } catch (error) {
        return response.status(500).json({ message: error.message || error, error: true, success: false });
    }
}

export async function userBannerController(request, response) {
    try {
        const imagesArr = [];
        const userId = request.userId;
        const files = request.files;
        const user = await UserModel.findById(userId);
        if (!user) {
            return response.status(500).json({ message: 'User not found', error: true, success: false });
        }

        // Optionally remove existing banner from Cloudinary
        try {
            if (user.banner && typeof user.banner === 'string' && user.banner.includes('res.cloudinary.com')) {
                const parts = user.banner.split('/');
                const fileWithExt = parts[parts.length - 1];
                const publicId = fileWithExt.split('.')[0];
                if (publicId) {
                    await cloudinary.uploader.destroy(publicId);
                }
            }
        } catch (e) {
            console.warn('Failed to delete previous banner from Cloudinary', e?.message || e);
        }

        const options = { use_filename: true, unique_filename: false, overwrite: true };
        for (let i = 0; i < files?.length; i++) {
            const result = await cloudinary.uploader.upload(files[i].path, options);
            if (result && result.secure_url) imagesArr.push(result.secure_url);
            try { if (files[i].path && fs.existsSync(files[i].path)) fs.unlinkSync(files[i].path); } catch (e) { /* ignore */ }
        }

        if (imagesArr.length > 0) {
            user.banner = imagesArr[0];
            await user.save();
        }

        return response.status(200).json({ id: userId, banner: imagesArr[0] || null });
    } catch (error) {
        return response.status(500).json({ message: error.message || error, error: true, success: false });
    }
}

export async function removeImageFromCloudinary(request, response) {
    const imgUrl = request.query.img;
    const urlArr = imgUrl.split("/");

    const image = urlArr[urlArr.length -1];

    const imageName = image.split(".")[0];

    if(imageName){
    const res = await cloudinary.uploader.destroy(imageName, (error, result) => {
       
    }
    );
    if (res) {
        response.status(200).send(res);
    }
}
}

export async function updateUserDetails(request, response) {
    try {
        const userId = request.userId; // set by auth middleware
    const { name, email, phone, address, banner, password, confirmPassword, username, firstName, lastName, gender, dob, dateofBirth } = request.body;

        const userExist = await UserModel.findById(userId);
        if (!userExist) {
            return response.status(400).send('The User Cannot be Updated!');
        }

        // prepare fields to update
        let verifyCode = '';
        const isEmailChanged = email && email !== userExist.email;
        if (isEmailChanged) {
            verifyCode = Math.floor(100000 + Math.random() * 900000).toString();
        }

    // password handling
    let hashedPassword = userExist.password;
        if (password) {
            // require confirmPassword and ensure it matches when changing password
            if (!confirmPassword) {
                return response.status(400).json({ message: 'confirmPassword is required when changing password', error: true, success: false });
            }
            const pwdTrim = String(password).trim();
            const confirmTrim = String(confirmPassword).trim();
            if (!pwdTrim || !confirmTrim) {
                return response.status(400).json({ message: 'Password cannot be empty', error: true, success: false });
            }
            if (pwdTrim !== confirmTrim) {
                return response.status(400).json({ message: 'Passwords do not match', error: true, success: false });
            }

            // require currentPassword for additional verification
            const currentPassword = request.body.currentPassword;
            if (!currentPassword) {
                return response.status(400).json({ message: 'currentPassword is required to change password', error: true, success: false });
            }

            // Safe debug: log presence and lengths (do NOT log actual passwords)
            try {
                console.debug('updateUserDetails: currentPassword present:', Boolean(currentPassword), 'currentPasswordLength:', currentPassword ? String(currentPassword).length : 0, 'storedHashPresent:', Boolean(userExist.password), 'storedHashLength:', userExist.password ? String(userExist.password).length : 0);
            } catch (e) { /* ignore logging errors */ }

            const isCurrentValid = await bcryptjs.compare(String(currentPassword), userExist.password);
            if (!isCurrentValid) {
                console.warn(`updateUserDetails: current password mismatch for user ${userId || userExist._id}`);
                return response.status(401).json({ message: 'Current password is incorrect', error: true, success: false });
            }

            const salt = await bcryptjs.genSalt(10);
            hashedPassword = await bcryptjs.hash(pwdTrim, salt);
            // record last password change time so clients can honor the 3-month lock
            // we'll attach this to the updatePayload below
        }

        // username / firstName / lastName handling
        const isUsernameChanged = username && username !== userExist.username;
        if (isUsernameChanged) {
            const other = await UserModel.findOne({ username });
            if (other && other._id.toString() !== userId) {
                return response.status(400).json({
                    success: false,
                    error: true,
                    message: 'Username is already taken'
                });
            }
        }

        // normalize date of birth (accept 'dob' or 'dateofBirth')
        let dobVal = null;
        const rawDob = dob ?? dateofBirth ?? userExist.dateofBirth;
        if (rawDob) {
            try {
                const d = (rawDob instanceof Date) ? rawDob : new Date(rawDob);
                if (!isNaN(d.getTime())) dobVal = d;
            } catch (e) {
                // ignore invalid date here; server-side validation will skip setting date
            }
        }

        // server-side phone validation: normalize and require 11 digits if provided
        let phoneClean = phone ?? userExist.phone ?? '';
        if (phoneClean) {
            const digitsOnly = String(phoneClean).replace(/[^0-9]/g, '');
            if (!/^[0-9]{11}$/.test(digitsOnly)) {
                return response.status(400).json({ message: 'Phone must be 11 digits (numbers only)', error: true, success: false });
            }
            phoneClean = digitsOnly;
        }

        const updatePayload = {
            username: username ?? userExist.username,
            firstName: firstName ?? userExist.firstName,
            lastName: lastName ?? userExist.lastName,
            // keep legacy `name` in sync if present in client code
            name: (firstName || lastName) ? `${firstName ?? userExist.firstName} ${lastName ?? userExist.lastName}` : userExist.name,
            email: email ?? userExist.email,
            phone: phoneClean ?? userExist.phone,
            address: address ?? userExist.address,
            banner: banner ?? userExist.banner,
            verify_email: isEmailChanged ? false : userExist.verify_email,
            password: hashedPassword,
            // optional profile fields
            gender: gender ?? userExist.gender,
            dateofBirth: dobVal ?? userExist.dateofBirth,
        };

        // If password changed, record lastPasswordChange so server and clients know when change occurred
        if (password) {
            updatePayload.lastPasswordChange = new Date();
        }
        if (isEmailChanged) {
            updatePayload.otp = verifyCode;
            updatePayload.otpExpiry = Date.now() + 3600000;
        }

        const updateUser = await UserModel.findByIdAndUpdate(
            userId,
            updatePayload,
            { new: true } // return the updated document
        );

        // If email changed, send verification code (handled below)
        if (isEmailChanged) {
            await sendEmailFun({
                sendTo: updateUser.email,
                subject: 'Verify your new email',
                text: '',
                html: VerificationEmail(updateUser.name || updateUser.firstName, verifyCode, updateUser.email),
            });
        }

        // If password was updated (client provided a password), send a confirmation email and record an audit
        if (password) {
            try {
                await sendEmailFun({
                    sendTo: updateUser.email,
                    subject: 'Your password was changed',
                    text: 'Your account password was changed. If this was not you, please contact support immediately.',
                    html: PasswordChangedEmail(updateUser.name || updateUser.firstName, updateUser.email),
                });
            } catch (err) {
                // don't fail the update if email sending fails, just log
                console.warn('Failed to send password change confirmation email:', err?.message || err);
            }

            // audit record
            try {
                const ip = request.ip || request.headers['x-forwarded-for'] || request.connection?.remoteAddress || null;
                const ua = request.headers['user-agent'] || null;
                const audit = new AuditModel({ userId: updateUser._id, action: 'password_changed', ip, userAgent: ua, meta: { source: 'updateUserDetails' } });
                await audit.save();
                console.info(`Password change audit created for user ${updateUser._id}`);
            } catch (err) {
                console.warn('Failed to create audit record for password change:', err?.message || err);
            }
        }

        return response.json({
            message: 'User updated successfully',
            error: false,
            success: true,
            user: updateUser,
        });
    } catch (error) {
        return response.status(500).json({
            message: error.message || error,
            error: true,
            success: false
        })
    }
}

export async function forgotPasswordController(request, response) {
    try {
        const { email, source } = request.body; // source: 'account' | 'forgot'
        const user = await UserModel.findOne({ email: email });
        if (!user) {
            return response.status(400).json({
                message: "Email not found",
                error: true,
                success: false
            });
        }

        // Enforce server-side cooldown for public/forgot flows: prevent sending another reset within 60s
        // Allow account-initiated requests (source: 'account') to bypass this short per-user cooldown
        const COOLDOWN_MS = 60 * 1000; // 60 seconds
        const isAccountRequest = String(source || '').toLowerCase() === 'account';
        if (!isAccountRequest && user.lastResetRequest && (Date.now() - new Date(user.lastResetRequest).getTime()) < COOLDOWN_MS) {
            return response.status(429).json({ message: 'Please wait before requesting another reset email', error: true, success: false });
        }

        let verifyCode = Math.floor(100000 + Math.random() * 900000).toString();

        // update otp fields and record lastResetRequest timestamp
        const updateUser = await UserModel.findByIdAndUpdate(user?._id, {
            otp: verifyCode,
            otpExpiry: Date.now() + 3600000,
            lastResetRequest: new Date(),
            resetSource: isAccountRequest ? 'account' : 'forgot',
            resetSourceExpiry: Date.now() + 3600000,
        }, { new: true });

        // choose template based on source
    const subject = isAccountRequest ? 'Confirm password change' : 'Password reset code';
    const htmlTemplate = isAccountRequest ? PasswordResetAccountEmail(user.name || user.firstName, verifyCode, email) : PasswordResetEmail(user.name || user.firstName, verifyCode, email);
        await sendEmailFun({
            sendTo: email,
            subject,
            text: `Your password reset code is ${verifyCode}`,
            html: htmlTemplate,
        });

        return response.json({ message: "Verification code sent to email", error: false, success: true });
    } catch (error) {
        return response.status(500).json({
            message: error.message || error,
            error: true,
            success: false
        })
    }
}

export async function verifyForgotPasswordOtp(request, response) {
    try {
        const { email, otp } = request.body;

        if (!email || !otp) {
            return response.status(400).json({
                message: 'Please provide all required fields',
                success: false,
                error: true,
            });
        }

        const user = await UserModel.findOne({ email });
        if (!user) {
            return response.status(400).json({
                message: 'User not found',
                success: false,
                error: true,
            });
        }

        if (!user.otp || String(user.otp) !== String(otp)) {
            return response.status(400).json({
                message: 'Invalid OTP code',
                success: false,
                error: true,
            });
        }

        // otpExpiry is stored as a Date; compare against Date.now()
        if (!user.otpExpiry || user.otpExpiry.getTime() <= Date.now()) {
            return response.status(400).json({
                message: 'OTP code has expired',
                success: false,
                error: true,
            });
        }

        // clear OTP and expiry and persist
        user.otp = null;
        user.otpExpiry = null;
        await user.save();

    // issue a short-lived reset token for authorizing password reset - include source so reset endpoint knows if this
    // was an unauthenticated forgot flow (allowed to bypass 90-day policy) or an account-initiated flow.
    const resetToken = jwt.sign({ id: user._id, source: 'forgot' }, process.env.JSON_WEB_TOKEN_SECRET_KEY, { expiresIn: '15m' });

        return response.status(200).json({
            message: 'OTP verified successfully',
            success: true,
            error: false,
            resetToken,
        });
    } catch (error) {
        return response.status(500).json({
            message: error.message || error,
            error: true,
            success: false,
        });
    }
}

// Server endpoint to allow single-click verification from email clients.
// GET /api/user/verify-reset-link?email=...&otp=...&mode=forgot
export async function verifyResetLinkController(request, response) {
    try {
        const { email, otp, mode } = request.query || {};
        if (!email || !otp) return response.status(400).send('Missing email or otp');

        const user = await UserModel.findOne({ email });
        if (!user) return response.status(400).send('User not found');

        if (!user.otp || String(user.otp) !== String(otp)) {
            return response.status(400).send('Invalid OTP');
        }

        // check expiry (otpExpiry can be Date or number)
        const expiryVal = user.otpExpiry;
        const expiryMs = (expiryVal && expiryVal.getTime) ? expiryVal.getTime() : Number(expiryVal || 0);
        if (!expiryMs || expiryMs <= Date.now()) {
            return response.status(400).send('OTP expired');
        }

        // clear OTP and persist
        // If this is an account-initiated flow, require the requester to be
        // authenticated as the same account before issuing a reset token.
        // This prevents one-click resets from other browsers/devices for
        // account-initiated password changes.
        if (String(mode).toLowerCase() === 'account') {
            // Determine requester id (prefer middleware-set userId, fallback to access token)
            let requesterId = request.userId;
            if (!requesterId) {
                try {
                    const token = request.cookies?.accessToken || (request.headers?.authorization || '').split(' ')[1] || null;
                    if (token) {
                        const payload = jwt.verify(token, process.env.SECRET_KEY_ACCESS_TOKEN);
                        if (payload && payload.id) requesterId = payload.id;
                    }
                } catch (err) {
                    // ignore token errors — we'll treat as unauthenticated
                    if (process.env.NODE_ENV !== 'production') console.debug('verifyResetLinkController: token decode failed', err?.message || err);
                }
            }

            if (!requesterId || String(requesterId) !== String(user._id)) {
                // Not authenticated as the same user — redirect to client login
                const client = process.env.CLIENT_URL || 'http://localhost:5173';
                const loginUrl = `${client.replace(/\/$/, '')}/login?email=${encodeURIComponent(email || '')}&returnTo=${encodeURIComponent(request.originalUrl || request.url)}`;
                const safeHtml = `<!doctype html>
                    <html>
                        <head>
                            <meta charset="utf-8" />
                            <meta name="viewport" content="width=device-width,initial-scale=1" />
                            <title>Sign in required</title>
                            <meta http-equiv="refresh" content="2;url=${loginUrl}" />
                            <style>body{font-family:system-ui,-apple-system,Segoe UI,Roboto,Helvetica,Arial;background:#f7fafc;color:#0f172a;display:flex;align-items:center;justify-content:center;height:100vh;margin:0} .card{max-width:720px;padding:24px;border-radius:12px;background:#fff;box-shadow:0 8px 30px rgba(15,23,42,0.08);text-align:center} a.btn{display:inline-block;margin-top:16px;padding:12px 18px;border-radius:8px;background:#06b6d4;color:#fff;text-decoration:none;font-weight:600}</style>
                        </head>
                        <body>
                            <div class="card">
                                <h2>Sign in to confirm change</h2>
                                <p>For security, please sign in to your account to confirm this password change.</p>
                                <a class="btn" href="${loginUrl}">Sign in</a>
                                <p style="margin-top:12px;color:#64748b;font-size:13px;">If the button doesn't work, copy and paste this URL into your browser:</p>
                                <p style="font-size:12px;word-break:break-all;color:#0f172a">${loginUrl}</p>
                            </div>
                        </body>
                    </html>`;

                response.setHeader('Content-Type', 'text/html; charset=utf-8');
                return response.status(200).send(safeHtml);
            }
        }

        // clear OTP and persist
        user.otp = null;
        user.otpExpiry = null;
        await user.save();

        // issue a short-lived reset token (forgot flow)
        const resetToken = jwt.sign({ id: user._id, source: 'forgot' }, process.env.JSON_WEB_TOKEN_SECRET_KEY, { expiresIn: '15m' });

                // redirect to client reset page with the resetToken as a query param so the client can proceed without asking for current password
                const client = process.env.CLIENT_URL || 'http://localhost:5173';
                const redirectUrl = `${client.replace(/\/$/, '')}/reset-password?email=${encodeURIComponent(email)}&mode=forgot&resetToken=${encodeURIComponent(resetToken)}`;

                // Many email clients open links inside constrained webviews and may block cross-origin redirects or navigation to localhost/dev ports.
                // Return a small HTML interstitial that attempts an automatic redirect but also shows a visible button/link as fallback.
                const safeHtml = `<!doctype html>
                        <html>
                            <head>
                                <meta charset="utf-8" />
                                <meta name="viewport" content="width=device-width,initial-scale=1" />
                                <title>Continue to reset password</title>
                                <meta http-equiv="refresh" content="3;url=${redirectUrl}" />
                                <style>body{font-family:system-ui,-apple-system,Segoe UI,Roboto,Helvetica,Arial;background:#f7fafc;color:#0f172a;display:flex;align-items:center;justify-content:center;height:100vh;margin:0} .card{max-width:720px;padding:24px;border-radius:12px;background:#fff;box-shadow:0 8px 30px rgba(15,23,42,0.08);text-align:center} a.btn{display:inline-block;margin-top:16px;padding:12px 18px;border-radius:8px;background:#06b6d4;color:#fff;text-decoration:none;font-weight:600}</style>
                                <script>
                                    // try immediate navigation; if blocked, the meta refresh and fallback button will still work
                                    try { window.location.replace(${JSON.stringify(redirectUrl)}); } catch (e) { /* ignore */ }
                                </script>
                            </head>
                            <body>
                                <div class="card">
                                    <h2>Continue to reset password</h2>
                                    <p>We're preparing your reset page. If you are not redirected automatically, click the button below to continue.</p>
                                    <a class="btn" href="${redirectUrl}">Open reset page</a>
                                    <p style="margin-top:12px;color:#64748b;font-size:13px;">If the button doesn't work, copy and paste this URL into your browser:</p>
                                    <p style="font-size:12px;word-break:break-all;color:#0f172a">${redirectUrl}</p>
                                </div>
                            </body>
                        </html>`;

                response.setHeader('Content-Type', 'text/html; charset=utf-8');
                return response.status(200).send(safeHtml);
    } catch (error) {
        console.error('verifyResetLinkController error', error?.message || error);
        return response.status(500).send('Server error');
    }
}

export async function resetPassword(request, response) {
    try {
        // Expect a short-lived reset token issued by verifyForgotPasswordOtp
        const authHeader = request.headers.authorization || '';
        const tokenFromHeader = authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;
        const resetToken = tokenFromHeader || request.body.resetToken;

        const { newPassword, confirmPassword } = request.body;

        if (!resetToken) {
            return response.status(401).json({ message: 'Reset token required', error: true, success: false });
        }

        if (!newPassword || !confirmPassword) {
            return response.status(400).json({ message: 'Please provide newPassword and confirmPassword', error: true, success: false });
        }

        // trim and compare to avoid mismatches due to accidental whitespace
        const newPwdTrim = String(newPassword).trim();
        const confirmPwdTrim = String(confirmPassword).trim();
            // Debugging: log token presence and trimmed lengths/equality (do not log actual passwords)
            console.debug('resetPassword called - tokenPresent:', !!resetToken, 'newLen:', newPwdTrim.length, 'confirmLen:', confirmPwdTrim.length, 'equal:', newPwdTrim === confirmPwdTrim);
        if (!newPwdTrim || !confirmPwdTrim) {
            return response.status(400).json({ message: 'Password cannot be empty', error: true, success: false });
        }

        if (newPwdTrim !== confirmPwdTrim) {
            return response.status(400).json({ message: 'Passwords do not match', error: true, success: false });
        }

        // verify token
        let payload;
        try {
            payload = jwt.verify(resetToken, process.env.JSON_WEB_TOKEN_SECRET_KEY);
        } catch (err) {
            return response.status(401).json({ message: 'Invalid or expired reset token', error: true, success: false });
        }

        const userId = payload.id;
        const user = await UserModel.findById(userId);
        if (!user) {
            return response.status(400).json({ message: 'User not found', error: true, success: false });
        }

        // Enforce policy: user can change password only once every 3 months (approx 90 days)
        // If the reset token was issued as part of a forgot-password flow (payload.source === 'forgot') then bypass this lock.
        const THREE_MONTHS_MS = 90 * 24 * 60 * 60 * 1000; // 90 days
        if (!(payload && payload.source === 'forgot')) {
            if (user.lastPasswordChange && ((Date.now() - new Date(user.lastPasswordChange).getTime()) < THREE_MONTHS_MS)) {
                return response.status(403).json({ message: 'Password can only be changed once every 3 months', error: true, success: false });
            }
        }

    // hash new password (use trimmed value)
    const salt = await bcryptjs.genSalt(10);
    const hashedPassword = await bcryptjs.hash(newPwdTrim, salt);

        await UserModel.findByIdAndUpdate(userId, {
            password: hashedPassword,
            otp: null,
            otpExpiry: null,
            lastPasswordChange: new Date(),
        });

        return response.json({ message: 'Password reset successfully', error: false, success: true });

    } catch (error) {
        return response.status(500).json({
            message: error.message || error,
            error: true,
            success: false,
        });
    }
}

export async function userDetails(request, response) {
    try {
        const userId = request.userId; // set by auth middleware
        const user = await UserModel.findById(userId).select('-password -refresh_token');

        return response.json({
            message: 'User details fetched successfully',
            error: false,
            success: true,
            user: user,
        });
    } catch (error) {
        return response.status(500).json({
            message: error.message || error,
            error: true,
            success: false
        })
    }
}

export async function resendVerificationController(request, response) {
    try {
        const { email } = request.body;
        if (!email) return response.status(400).json({ success: false, error: true, message: 'Email is required' });

        const user = await UserModel.findOne({ email });
        if (!user) return response.status(400).json({ success: false, error: true, message: 'User not found' });

        // If already verified, inform client
        if (user.verify_email === true) {
            return response.status(400).json({ success: false, error: true, message: 'Email already verified' });
        }

        const verifyCode = Math.floor(100000 + Math.random() * 900000).toString();
        user.otp = verifyCode;
        user.otpExpiry = Date.now() + 3600000; // 1 hour
        await user.save();

        // send verification email
            await sendEmailFun({
                sendTo: user.email,
                subject: 'Verify your email - code resent',
                text: `Your verification code is ${verifyCode}`,
                html: VerificationEmail(user.name || user.firstName, verifyCode, user.email),
            });

        return response.status(200).json({ success: true, error: false, message: 'Verification code resent to email' });
    } catch (error) {
        return response.status(500).json({ message: error.message || error, error: true, success: false });
    }
}

// Development-only debug endpoint to inspect incoming cookies and headers.
export async function debugRequestController(request, response) {
    try {
        if (process.env.NODE_ENV === 'production') {
            return response.status(404).json({ message: 'Not found' });
        }

        return response.status(200).json({
            message: 'Debug info',
            error: false,
            success: true,
            data: {
                cookies: request.cookies || {},
                authorization: request.headers?.authorization || null,
                userId: request.userId || null,
            },
        });
    } catch (error) {
        return response.status(500).json({ message: error.message || error, error: true, success: false });
    }
}

// Check whether given currentPassword matches the authenticated user's password
export async function checkCurrentPassword(request, response) {
    try {
        const userId = request.userId; // set by auth middleware
        const { currentPassword } = request.body || {};
        if (!userId) return response.status(401).json({ message: 'Unauthorized', error: true, success: false });
        if (!currentPassword) return response.status(400).json({ message: 'currentPassword is required', error: true, success: false });

        const user = await UserModel.findById(userId).select('+password');
        if (!user) return response.status(400).json({ message: 'User not found', error: true, success: false });

        const match = await bcryptjs.compare(String(currentPassword), user.password);
        return response.status(200).json({ match: Boolean(match) });
    } catch (error) {
        console.error('checkCurrentPassword error', error?.message || error);
        return response.status(500).json({ message: error.message || error, error: true, success: false });
    }
}

export async function getDashboardData(request, response) {
    try {
        const userId = request.userId;
        if (!userId) return response.status(401).json({ error: 'Unauthorized' });

        const user = await UserModel.findById(userId).select('dashboardData');
        if (!user) return response.status(404).json({ error: 'User not found' });

        return response.json({ data: user.dashboardData || {} });
    } catch (error) {
        console.error('getDashboardData error', error?.message || error);
        return response.status(500).json({ error: error.message || error });
    }
}

export async function updateDashboardData(request, response) {
    try {
        const userId = request.userId;
        if (!userId) return response.status(401).json({ error: 'Unauthorized' });

        const updates = request.body || {};
        const allowedFields = ['budgetTotal', 'groceryList', 'selectedMonth', 'expenseCategories', 'transactions'];
        const filteredUpdates = {};
        for (const field of allowedFields) {
            if (updates.hasOwnProperty(field)) {
                filteredUpdates[`dashboardData.${field}`] = updates[field];
            }
        }

        if (Object.keys(filteredUpdates).length === 0) {
            return response.status(400).json({ error: 'No valid fields to update' });
        }

        const user = await UserModel.findByIdAndUpdate(userId, { $set: filteredUpdates }, { new: true });
        if (!user) return response.status(404).json({ error: 'User not found' });

        return response.json({ data: user.dashboardData });
    } catch (error) {
        console.error('updateDashboardData error', error?.message || error);
        return response.status(500).json({ error: error.message || error });
    }
}

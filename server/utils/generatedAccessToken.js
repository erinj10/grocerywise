import jwt from 'jsonwebtoken';

// Accepts either a user document/object or a user id string
const generatedAccessToken = async (user) => {
    let payload = {};
    if (!user) throw new Error('generatedAccessToken: missing user');
    // If caller passed an object with _id/email/role fields, prefer those
    if (typeof user === 'object' && user._id) {
        payload.id = user._id || (user.id ?? null);
        payload.email = user.email || null;
        payload.role = user.role || null;
    } else if (typeof user === 'string' || typeof user === 'number') {
        payload.id = String(user);
    } else {
        // fallback: try to string-coerce
        try { payload.id = String(user); } catch (e) { payload.id = null; }
    }

    const token = await jwt.sign(
        payload,
        process.env.SECRET_KEY_ACCESS_TOKEN,
        { expiresIn: '1d' } // token valid for 1 day
    );

    return token;
};

export default generatedAccessToken;

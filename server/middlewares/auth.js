import jwt from "jsonwebtoken";

const auth = async (request, response, next) => {
    try {
        // Prefer Authorization header (Bearer) when present so API clients that send a bearer token
        // are not affected by a different accessToken cookie set by the storefront (same-site cookie
        // collisions can occur when using the same domain for both admin and client). Fall back to
        // the cookie if no header is provided.
        const authHeader = request?.headers?.authorization || '';
        const headerToken = authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;
        const cookieToken = request?.cookies?.accessToken || null;
        const token = headerToken || cookieToken;
        if (!token) {
            return response.status(401).json({ message: 'Provide Token', error: true, success: false });
        }

        const decode = await jwt.verify(token, process.env.SECRET_KEY_ACCESS_TOKEN);
        if(!decode) {
            return response.status(401).json({
                message : "You are not authorized",
                error : true,
                success : false
            })
        }

        request.userId = decode.id;
        request.userRole = decode.role;
        next();
    } catch (error) {
        // Log the underlying JWT/verification error for debugging. Do not expose full
        // error details to clients in production; return a safe 401 message instead.
        console.error('auth middleware error:', error && (error.message || error));
        return response.status(401).json({
            message: 'Invalid or expired token',
            error: true,
            success: false,
        });
    }
}

export default auth;
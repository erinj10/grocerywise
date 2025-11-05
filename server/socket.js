import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';

export let io = null;

export function initSocket(server) {
  // Update CORS origins to match the current running ports
  const DEFAULT_CLIENT = process.env.CLIENT_URL || 'http://localhost:5173';
  const DEV_ALLOWED = [DEFAULT_CLIENT, 'http://localhost:5173', 'http://localhost:5174', 'http://localhost:5175'];

  io = new Server(server, {
    cors: {
      origin: (origin, callback) => {
        // Allow requests with no origin (curl, server-to-server)
        if (!origin) return callback(null, true);
        // Allow if origin exactly matches configured client or common dev hosts
        if (DEV_ALLOWED.includes(origin)) return callback(null, true);
        // In non-production allow any localhost origin (helps when Vite picks another port)
        if (process.env.NODE_ENV !== 'production' && origin.startsWith('http://localhost')) return callback(null, true);
        // Otherwise enforce strict match
        return callback(new Error('CORS policy: origin not allowed'), false);
      },
      credentials: true,
    },
  });

  // Optional authentication for socket connections: accept token via
  // - socket.handshake.auth.token (client-side socket auth payload)
  // - Authorization header (Bearer token) in handshake headers
  // This mirrors HTTP auth behavior so admin clients that cannot send cookies
  // for sockets can still authenticate via token.
  io.use((socket, next) => {
    try {
      const auth = socket.handshake && socket.handshake.auth ? socket.handshake.auth : {};
      const headers = socket.handshake && socket.handshake.headers ? socket.handshake.headers : {};
      const token = auth.token || (headers.authorization ? (headers.authorization.startsWith('Bearer ') ? headers.authorization.split(' ')[1] : headers.authorization) : null);
      if (!token) {
        // allow anonymous connections in dev, but log for debugging
        if (process.env.NODE_ENV !== 'production') {
          console.debug('socket auth: no token provided for', socket.id);
        }
        return next();
      }
      const payload = jwt.verify(token, process.env.SECRET_KEY_ACCESS_TOKEN);
      if (payload && payload.id) {
        socket.userId = payload.id;
        socket.userRole = payload.role || null;
        if (process.env.NODE_ENV !== 'production') console.debug('socket auth success', { id: socket.userId, role: socket.userRole });
      }
      return next();
    } catch (err) {
      console.warn('socket auth failed', err?.message || err);
      // reject the connection with an error which will be visible in client handshake
      return next(new Error('Authentication error'));
    }
  });

  io.on('connection', (socket) => {
    console.log('Socket connected:', socket.id, 'userId=', socket.userId || null);
    // If socket authenticated with a userId, join a private room for that user so server
    // can emit user-targeted events (e.g., order updates for that customer's orders)
    try {
      if (socket.userId) socket.join(`user:${socket.userId}`);
    } catch (e) { /* ignore */ }
    socket.on('disconnect', () => {
      console.log('Socket disconnected:', socket.id);
    });
  });

  return io;
}

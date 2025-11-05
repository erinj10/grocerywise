import express from 'express';
import http from 'http';
import { initSocket } from './socket.js';
import cors from 'cors';
import dotenv from 'dotenv';
dotenv.config();
import cookieParser from 'cookie-parser'
import morgan from 'morgan'; 
import helmet from 'helmet'
import connectDB from './config/connectDB.js';
import userRouter from './route/user.route.js';
import categoryRouter from './route/category.route.js';
import productRouter from './route/product.route.js';
import cartRouter from './route/cart.route.js';
import mylistRouter from './route/mylist.route.js';
import bannerRouter from './route/banner.route.js';
import paypalRouter from './route/paypal.route.js';
import orderRouter from './route/order.route.js';
import adminOrderRouter from './route/admin.order.route.js';
import adminMetricsRouter from './route/admin.metrics.route.js';
import adminCustomersRouter from './route/admin.customers.route.js';


const app = express();
// Configure CORS to allow credentials and a specific origin (set CLIENT_URL in env for frontend origin)
// Allow common local dev ports (Vite may pick 5173, 5174, 5175, etc.). In production use a fixed CLIENT_URL.
const DEFAULT_CLIENT = process.env.CLIENT_URL || 'http://localhost:5173';
const DEV_ALLOWED = [DEFAULT_CLIENT, 'http://localhost:5173', 'http://localhost:5174', 'http://localhost:5175'];

app.use(cors({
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
}));

// Handle preflight OPTIONS requests without registering a path pattern (avoids path-to-regexp errors)
app.use((req, res, next) => {
    if (req.method === 'OPTIONS') {
        // cors() ran earlier and set the headers; end preflight with 204 No Content
        return res.sendStatus(204);
    }
    next();
});

app.use(express.json());
app.use(cookieParser());
// Use a common morgan format
app.use(morgan('dev'));
app.use(helmet({
    crossOriginResourcePolicy : false,
})); 

app.get("/", (request, response) => {
    response.json({ message: "Server is Running" + process.env.PORT })
    });

app.use("/api/user", userRouter);
app.use("/api/category", categoryRouter);
app.use("/api/product", productRouter);
app.use("/api/cart", cartRouter);
app.use("/api/myList", mylistRouter);
app.use("/api/banners", bannerRouter);
app.use('/api/paypal', paypalRouter);
app.use('/api/orders', orderRouter);
app.use('/api/admin/orders', adminOrderRouter);
app.use('/api/admin/metrics', adminMetricsRouter);
app.use('/api/admin/customers', adminCustomersRouter);

connectDB().then(() => {
    const server = http.createServer(app);
    // initialize socket.io
    const io = initSocket(server);

    server.listen(process.env.PORT, () => {
        console.log("Server (with sockets) is running", process.env.PORT);
    })
})
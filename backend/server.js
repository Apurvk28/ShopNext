import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import connectDB from "./src/config/db.js";
import authRoutes from "./src/routes/authRoutes.js";
import productRoutes from "./src/routes/productRoutes.js";
import orderRoutes from "./src/routes/orderRoutes.js";
import paymentRoutes from "./src/routes/paymentRoutes.js";
import analyticsRoutes from "./src/routes/analyticsRoutes.js";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Verify critical environment variables
if (!process.env.MONGO_URI && !process.env.MONGODB_URI) {
    console.error("[CRITICAL ERROR] Missing required environment variable: MONGO_URI (or MONGODB_URI)");
}
if (!process.env.JWT_SECRET) {
    console.error("[CRITICAL ERROR] Missing required environment variable: JWT_SECRET");
}

connectDB();

const app = express();
const PORT = process.env.PORT || 5000;

// Trust first proxy (required on Render for accurate IP rate limiting)
app.set("trust proxy", 1);

// Security HTTP headers (CSP configured for Razorpay checkout & 3DS/UPI flows, Cloudinary, Google Fonts, and Three.js/inline styles)
app.use(helmet({
    crossOriginEmbedderPolicy: false,
    crossOriginOpenerPolicy: { policy: "same-origin-allow-popups" },
    crossOriginResourcePolicy: { policy: "cross-origin" },
    referrerPolicy: { policy: "strict-origin-when-cross-origin" },
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            scriptSrc: ["'self'", "'unsafe-inline'", "https://checkout.razorpay.com", "https://*.razorpay.com"],
            styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
            fontSrc: ["'self'", "data:", "https://fonts.gstatic.com"],
            imgSrc: ["'self'", "data:", "blob:", "https://res.cloudinary.com", "https://cdn.21st.dev", "https://*.razorpay.com"],
            mediaSrc: ["'self'", "blob:", "https://images.shadcnspace.com", "https://res.cloudinary.com"],
            connectSrc: ["'self'", "https://api.razorpay.com", "https://lumberjack.razorpay.com", "https://checkout.razorpay.com", "https://*.razorpay.com", "https://fonts.googleapis.com", "https://fonts.gstatic.com"],
            frameSrc: ["'self'", "https://api.razorpay.com", "https://checkout.razorpay.com", "https://*.razorpay.com"],
            formAction: ["'self'", "https://api.razorpay.com", "https://checkout.razorpay.com", "https://*.razorpay.com"],
            workerSrc: ["'self'", "blob:"],
        },
    },
}));

// Restrictive CORS configuration (supports CLIENT_URL, Render same-origin URL, and local Vite dev)
const allowedOrigins = [
    ...(process.env.CLIENT_URL ? process.env.CLIENT_URL.split(",").map(url => url.trim()).filter(Boolean) : []),
    ...(process.env.RENDER_EXTERNAL_URL ? [process.env.RENDER_EXTERNAL_URL.trim()] : []),
    ...(process.env.NODE_ENV !== "production" ? ["http://localhost:5173", "http://127.0.0.1:5173"] : []),
];

app.use(cors({
    origin: (origin, callback) => {
        // Allow requests with no origin (same-origin GETs, curl, mobile apps) or whitelisted origins
        if (!origin || allowedOrigins.includes(origin)) {
            callback(null, true);
        } else {
            callback(new Error("CORS policy violation: origin not permitted"));
        }
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"]
}));

// Body parsing with payload size limits to mitigate DoS
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));

// Rate limiters
const generalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: "Too many requests from this IP, please try again later" }
});

const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 20, // 20 attempts per 15 minutes
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: "Too many authentication attempts. Please try again after 15 minutes." }
});

app.use("/api", generalLimiter);
app.use("/api/auth/login", authLimiter);
app.use("/api/auth/register", authLimiter);

// Health check endpoint
app.get("/api/health", (req, res) => {
    res.status(200).json({ status: "healthy", timestamp: new Date().toISOString() });
});

// Application Routes
app.use("/api/auth", authRoutes);
app.use("/api/products", productRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/payment", paymentRoutes);
app.use("/api/analytics", analyticsRoutes);

// Unknown API routes always return JSON 404 (never frontend HTML)
app.use("/api", (req, res) => {
    res.status(404).json({ message: `Route ${req.originalUrl} not found` });
});

// Serve compiled React frontend in monolithic production
const frontendDistPath = path.resolve(__dirname, "../frontend/dist");
const frontendIndexPath = path.join(frontendDistPath, "index.html");

if (fs.existsSync(frontendIndexPath)) {
    app.use(express.static(frontendDistPath));

    // Express 5 compatible SPA fallback for client-side React Router routes
    app.use((req, res, next) => {
        if (req.method !== "GET") {
            return next();
        }
        return res.sendFile(frontendIndexPath);
    });
} else {
    app.use((req, res) => {
        res.status(404).json({ message: `Route ${req.originalUrl} not found (frontend build not found)` });
    });
}

// Centralized Error Handling Middleware
app.use((err, req, res, next) => {
    console.error("Internal Server Error:", err.message);
    const statusCode = err.status || 500;
    res.status(statusCode).json({
        message: process.env.NODE_ENV === "production"
            ? "An unexpected error occurred"
            : err.message || "Internal server error"
    });
});

app.listen(PORT, () => {
    console.log(`Server is running in ${process.env.NODE_ENV || "development"} mode on port ${PORT}`);
});

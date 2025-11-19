import express from 'express';
import session from "express-session";
import cors from 'cors';
import dotenv from 'dotenv';
import authRoutes from './routes/googleAuth.js';
import passportConfig from './config/passport.js';
import { connectDB } from './db/index.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors()); // Enable CORS
app.use(express.json()); // Parse JSON bodies
app.use(express.urlencoded({ extended: true })); // Parse URL-encoded bodies

// Session middleware (required for Passport)
app.use(
  session({
    secret: process.env.SESSION_SECRET || "armeta-secret-key",
    resave: false,
    saveUninitialized: false,
    cookie: {
      secure: false, // Set true jika production dengan HTTPS
      maxAge: 24 * 60 * 60 * 1000, // 24 hours
    },
  })
);

app.use(passportConfig.initialize());
app.use(passportConfig.session());

// Routes
app.use("/auth", authRoutes);

app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "ARMETA API Server is running",
    version: "1.0.0",
  });
});

// 404 Handler - harus setelah semua routes
app.use(notFoundHandler);

// Error Handler - harus di paling akhir
app.use(errorHandler);

// Start server
const startServer = async () => {
  try {
    await connectDB();
    app.listen(PORT, () => {
      console.log(`Server is running on port ${PORT}`);
      console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
};

startServer();

export default app;

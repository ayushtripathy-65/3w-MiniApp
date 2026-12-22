const path = require('path');
const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');

// Load environment variables before importing modules that inspect them
dotenv.config();

const connectDB = require('./config/db');
const { isCloudinaryConfigured } = require('./config/cloudinary');
const authRoutes = require('./routes/authRoutes');
const postRoutes = require('./routes/postRoutes');
const { UPLOADS_DIR } = require('./middleware/upload');
const { notFound, errorHandler } = require('./middleware/errorHandler');

if (!process.env.JWT_SECRET) {
  console.error('Error: JWT_SECRET is not defined in environment variables.');
  process.exit(1);
}

const app = express();

// Build allowed CORS origins list from CLIENT_URL (supports comma-separated URLs)
const configuredOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean);

const corsOptions = {
  origin: (origin, callback) => {
    // Allow requests without Origin header (e.g., curl, mobile apps, Render health checks)
    if (!origin) return callback(null, true);
    const normalizedOrigin = origin.replace(/\/+$/, '');
    if (
      configuredOrigins.includes('*') ||
      configuredOrigins.includes(normalizedOrigin) ||
      (process.env.NODE_ENV !== 'production' && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(normalizedOrigin))
    ) {
      return callback(null, true);
    }
    return callback(new Error(`CORS policy blocked origin: ${origin}`));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
};

app.use(cors(corsOptions));
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

// Serve local uploaded images when using Multer disk fallback
app.use('/uploads', express.static(path.resolve(UPLOADS_DIR)));

// Health check endpoint for Render / uptime monitoring
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    status: 'ok',
    storage: isCloudinaryConfigured() ? 'cloudinary' : 'local',
    timestamp: new Date().toISOString(),
  });
});

app.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'Mini Social Post API is running',
    docs: '/api/health',
  });
});

// Mount API routes
app.use('/api/auth', authRoutes);
app.use('/api/posts', postRoutes);

// Error handlers
app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

connectDB().then(() => {
  app.listen(PORT, () => {
    console.log(
      `Server running on port ${PORT} (${process.env.NODE_ENV || 'development'}) | Image storage: ${
        isCloudinaryConfigured() ? 'Cloudinary' : 'Local (/uploads)'
      }`
    );
  });
});

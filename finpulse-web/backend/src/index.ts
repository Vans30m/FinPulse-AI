import express, { Request, Response, NextFunction } from 'express';
import http from 'node:http';
import cors from 'cors';
import compression from 'compression';
import helmet from 'helmet';
import 'dotenv/config';
import { prisma } from './prisma.js';
import searchRoutes from './routes/search.js';
import newsRoutes from './routes/news.js';
import aiRoutes from './routes/ai.js';
import assetRoutes from './routes/assets.js';
import authRoutes from './routes/auth.js';
import profileRoutes from './routes/profile.js';
import watchlistRoutes from './routes/watchlists.js';
import portfolioRoutes from './routes/portfolio.js';
import { globalLimiter, sqlInjectionSanitizer } from './utils/security.js';

const app = express();
const PORT = process.env.PORT || 3000;
const isProduction = process.env.NODE_ENV === 'production';

app.set('trust proxy', 1);
app.set('etag', false);

app.use(compression());

// SEC-06 FIX: Add helmet for security headers — CSP, HSTS, X-Frame-Options,
// X-Content-Type-Options, Referrer-Policy, and more. Configured to allow the
// frontend origin and the external CDN/API domains the app depends on.
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'"], // Vite injects inline scripts in dev
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:', 'https:'],
      connectSrc: ["'self'", 'https://generativelanguage.googleapis.com', 'https://api.groq.com'],
      frameAncestors: ["'none'"],
      objectSrc: ["'none'"],
      ...(isProduction ? {} : { upgradeInsecureRequests: null }),
    },
  },
  crossOriginEmbedderPolicy: false, // Disable for iframe-embedded charts compatibility
  crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
  crossOriginResourcePolicy: { policy: 'cross-origin' },
}));
const allowedOrigins = isProduction ? [] : ['http://localhost:5173', 'http://localhost:3000'];
if (process.env.FRONTEND_URL) {
  allowedOrigins.push(...process.env.FRONTEND_URL.split(',').map(o => o.trim()).filter(Boolean));
}

app.use(cors({
  origin: (origin, cb) => {
    const isLocalhostDev = !isProduction && origin && /^https?:\/\/localhost:\d+$/.test(origin);
    if (!origin || allowedOrigins.includes(origin) || isLocalhostDev) {
      return cb(null, true);
    }
    cb(new Error(`Blocked by CORS: ${origin}`));
  },
  credentials: true,
  maxAge: 86400,
}));
app.use(express.json());

// Global security sanitizers & rate limiters
app.use(globalLimiter);
app.use(sqlInjectionSanitizer);

// Prevent browser/proxy 304 caching on authenticated dynamic API responses
app.use('/api', (req: Request, res: Response, next: NextFunction) => {
  if (req.headers.authorization) {
    res.setHeader('Cache-Control', 'private, no-store, max-age=0');
  }
  next();
});

// Root endpoint
app.get('/', (_req: Request, res: Response) => {
  res.status(200).json({
    message: 'FinPulse AI Backend API is running.',
    healthCheck: '/health',
    version: '1.0.0'
  });
});

// Health check endpoint
app.get('/health', (_req: Request, res: Response) => {
  res.status(200).json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    env: process.env.NODE_ENV || 'development',
    frontendUrl: process.env.FRONTEND_URL || 'Not Set'
  });
});

// Search API
app.use('/api', searchRoutes);

// News API
app.use('/api', newsRoutes);

// AI API
app.use('/api/ai', aiRoutes);

// Asset Details API
app.use('/api', assetRoutes);

// Auth API
app.use('/api/auth', authRoutes);

// Profile API
app.use('/api/profile', profileRoutes);

// Watchlist API
app.use('/api', watchlistRoutes);

// Portfolio API
app.use('/api', portfolioRoutes);

// Clean JSON 404 handler
app.use((req: Request, res: Response) => {
  res.status(404).json({ error: 'Endpoint not found', path: req.originalUrl });
});

// Global Express error handler
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error('[Server] Unhandled route error:', err.message);
  res.status(500).json({ error: 'Internal server error' });
});

let server: http.Server | null = null;
let isShuttingDown = false;

async function shutdown(signal: string, exitCode = 0) {
  if (isShuttingDown) return;
  isShuttingDown = true;
  console.error(`[Server] Shutting down (${signal})...`);

  const forceExitTimer = setTimeout(() => {
    console.error('[Server] Forced exit after shutdown timeout');
    process.exit(exitCode || 1);
  }, 10_000);
  forceExitTimer.unref();

  try {
    if (server) {
      await new Promise<void>((resolve) => server!.close(() => resolve()));
    }
    await prisma.$disconnect();
  } catch (err) {
    console.error('[Server] Error during shutdown:', err);
  } finally {
    process.exit(exitCode);
  }
}

process.on('SIGINT', () => void shutdown('SIGINT', 0));
process.on('SIGTERM', () => void shutdown('SIGTERM', 0));
process.on('uncaughtException', (err) => {
  console.error('CRITICAL: Uncaught Exception:', err);
  void shutdown('uncaughtException', 1);
});
process.on('unhandledRejection', (reason, promise) => {
  console.error('CRITICAL: Unhandled Rejection at:', promise, 'reason:', reason);
  void shutdown('unhandledRejection', 1);
});

async function startServer() {
  try {
    await prisma.$connect();
    console.log('[Database] Connected successfully');

    server = app.listen(Number(PORT), '0.0.0.0', () => {
      console.error(`[Server] running on port ${PORT}`);
    });
    // Prevent 5s Node default keep-alive timeout from dropping sockets mid-transfer behind Cloudflare/Render proxies
    server.keepAliveTimeout = 65_000;
    server.headersTimeout = 66_000;
  } catch (err) {
    console.error('[Database] Connection failed on startup:', err);
    process.exit(1);
  }
}

void startServer();
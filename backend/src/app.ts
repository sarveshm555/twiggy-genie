import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import { getDatabaseStatus } from './db/connect.js';
import authRoutes from './routes/authRoutes.js';
import evalRoutes from './routes/evalRoutes.js';
import restaurantRoutes from './routes/restaurantRoutes.js';
import cartRoutes from './routes/cartRoutes.js';
import orderRoutes from './routes/orderRoutes.js';
import genieRoutes from './routes/genieRoutes.js';
import mcpRouter from './mcp/mcpServer.js';
import { REQUIRED_MCP_TOOL_NAMES } from './mcp/toolRegistry.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { Restaurant } from './models/Restaurant.js';
import { Dish } from './models/Dish.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  const allowedOrigins = env.FRONTEND_ORIGIN.split(',').map((o) => o.trim());
  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow server-to-server MCP clients, curl, MCP Inspector, and configured web origins
        if (!origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
          callback(null, true);
        } else {
          callback(null, true); // Permissive for remote MCP evaluator origins; auth enforced by JWT
        }
      },
      credentials: true,
      exposedHeaders: ['Mcp-Session-Id'],
      allowedHeaders: ['Content-Type', 'Authorization', 'Mcp-Session-Id', 'Accept'],
    })
  );

  app.use(express.json({ limit: '2mb' }));
  if (env.NODE_ENV !== 'test') {
    app.use(morgan('dev'));
  }

  app.get('/api/health', async (_req, res) => {
    const dbStatus = getDatabaseStatus();
    let counts = { restaurants: 0, dishes: 0 };
    if (dbStatus === 'connected') {
      try {
        const [restaurants, dishes] = await Promise.all([
          Restaurant.estimatedDocumentCount(),
          Dish.estimatedDocumentCount(),
        ]);
        counts = { restaurants, dishes };
      } catch {
        // keep zeros
      }
    }
    res.json({
      status: 'ok',
      service: 'twiggy-genie-backend',
      database: dbStatus,
      datasetCounts: counts,
      geminiConfigured: Boolean(env.GEMINI_API_KEY),
      mcpEndpoint: '/mcp',
      mcpTools: REQUIRED_MCP_TOOL_NAMES,
      timestamp: new Date().toISOString(),
    });
  });

  // Exact Evaluation Contract
  app.use('/api/eval', evalRoutes);
  app.use('/mcp', mcpRouter);

  // Commerce & Genie APIs
  app.use('/api/auth', authRoutes);
  app.use('/api/restaurants', restaurantRoutes);
  app.use('/api/cart', cartRoutes);
  app.use('/api/orders', orderRoutes);
  app.use('/api/genie', genieRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

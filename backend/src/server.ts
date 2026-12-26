import { env } from './config/env.js';
import { connectDatabase, disconnectDatabase } from './db/connect.js';
import { createApp } from './app.js';

async function bootstrap() {
  const app = createApp();

  if (env.MONGODB_URI) {
    try {
      await connectDatabase(env.MONGODB_URI);
      console.log('Connected to MongoDB Atlas.');
    } catch (err) {
      console.error('MongoDB connection failed:', err instanceof Error ? err.message : err);
      process.exit(1);
    }
  } else {
    console.warn(
      'WARNING: MONGODB_URI is empty. Set it in backend/.env before calling database-backed routes.'
    );
  }

  const server = app.listen(env.PORT, () => {
    console.log(`Twiggy Genie backend listening on http://localhost:${env.PORT}`);
    console.log(`  Health check: http://localhost:${env.PORT}/api/health`);
    console.log(`  Eval token:   POST http://localhost:${env.PORT}/api/eval/token`);
    console.log(`  MCP endpoint: POST http://localhost:${env.PORT}/mcp`);
  });

  const shutdown = async () => {
    server.close();
    await disconnectDatabase();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

bootstrap();

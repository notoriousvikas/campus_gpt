import { createApp } from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import { env, isGroqConfigured } from './config/env.js';
import { getEmbeddingPipeline } from './rag/embeddings.js';

async function bootstrap() {
  const app = createApp();

  try {
    await connectDB();
  } catch (err) {
    console.error('[DB] Initial connection failed:', err instanceof Error ? err.message : err);
    console.warn('[DB] Server will start, but DB-backed endpoints require a valid MONGODB_URI.');
  }

  const server = app.listen(env.PORT, () => {
    console.log(`\n========================================`);
    console.log(` CampusGPT Backend API running on :${env.PORT}`);
    console.log(` Health check : http://localhost:${env.PORT}/api/health`);
    console.log(` Groq Model   : ${env.GROQ_MODEL} (${isGroqConfigured() ? 'key configured' : 'MISSING GROQ_API_KEY'})`);
    console.log(` Embeddings   : ${env.EMBEDDING_MODEL}`);
    console.log(`========================================\n`);

    // Warm up the local Transformers.js embedding model in the background
    if (env.NODE_ENV !== 'test') {
      getEmbeddingPipeline().catch((err) => {
        console.warn('[Embeddings] Background warmup skipped:', err instanceof Error ? err.message : err);
      });
    }
  });

  const shutdown = async (signal: string) => {
    console.log(`\n[Server] Received ${signal}. Shutting down gracefully...`);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('unhandledRejection', (reason) => {
    console.error('[Server] Unhandled promise rejection:', reason);
  });
  process.on('uncaughtException', (err) => {
    console.error('[Server] Uncaught exception:', err);
    process.exit(1);
  });
}

bootstrap();

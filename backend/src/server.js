import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { env } from './config/env.js';
import { logger } from './utils/logger.js';
import { getStoreSettings } from './services/settingsService.js';

let server;

async function start() {
  try {
    await connectDatabase();
    await getStoreSettings();
    logger.info('MongoDB connected successfully');

    const app = createApp();
    server = app.listen(env.port, () => {
      logger.info(`Bambino backend API running`, {
        port: env.port,
        env: env.nodeEnv,
        docs: `${env.publicApiUrl}/api/v1/docs`,
      });
    });
  } catch (err) {
    logger.error('Failed to start backend server', { error: err.message });
    process.exit(1);
  }
}

async function shutdown(signal) {
  logger.info(`Received ${signal}. Shutting down gracefully...`);
  try {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await disconnectDatabase();
    logger.info('Shutdown complete');
    process.exit(0);
  } catch (err) {
    logger.error('Error during graceful shutdown', { error: err.message });
    process.exit(1);
  }
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

process.on('unhandledRejection', (reason) => {
  logger.error('Unhandled promise rejection', { error: String(reason) });
});

start();

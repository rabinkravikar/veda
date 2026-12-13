import http from 'http';
import app from './app.js';
import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import { initSocketServer } from './config/socket.js';
import { startScheduledArticlePublisher } from './services/scheduled-article-publisher.service.js';

const startServer = async () => {
  await connectDB();
  startScheduledArticlePublisher();

  const httpServer = http.createServer(app);
  initSocketServer(httpServer);

  httpServer.listen(env.port, () => {
    console.log(
      `[Veda Dharma] Backend server running on http://localhost:${env.port} (${env.nodeEnv})`
    );
  });
};

startServer().catch((err) => {
  console.error('[Veda Dharma] Fatal startup error:', err);
  process.exit(1);
});

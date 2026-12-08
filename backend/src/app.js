import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import { env } from './config/env.js';
import apiRoutes from './routes/index.js';
import { persistLocalStore } from './utils/localStore.js';
import {
  notFoundMiddleware,
  errorHandlerMiddleware,
} from './middleware/error.middleware.js';

const app = express();

app.use(helmet());
app.use(
  cors({
    origin: [env.clientUrl, 'http://localhost:5173', 'http://127.0.0.1:5173'],
    credentials: true,
  })
);
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));
app.use((req, res, next) => {
  res.once('finish', () => {
    try {
      persistLocalStore();
    } catch (error) {
      console.error('[DB] Failed to persist local state:', error.message);
    }
  });
  next();
});

if (env.nodeEnv !== 'test') {
  app.use(morgan('dev'));
}

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
});

app.use('/api/v1', apiLimiter, apiRoutes);

app.get('/', (_req, res) => {
  res.json({
    name: 'VEDA DHARMA Sacred Platform API',
    docs: '/api/v1/health',
    status: 'operational',
  });
});

app.use(notFoundMiddleware);
app.use(errorHandlerMiddleware);

export default app;

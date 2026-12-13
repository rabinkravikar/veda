import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import { env } from './config/env.js';
import apiRoutes from './routes/index.js';
import { activityAuditMiddleware } from './middleware/activity-audit.middleware.js';
import { buildPublicSitemapXml, buildRobotsTxt } from './services/seo-discovery.service.js';
import {
  notFoundMiddleware,
  errorHandlerMiddleware,
} from './middleware/error.middleware.js';

const app = express();
app.set('trust proxy', env.trustProxyHops);

app.use(helmet());
app.use(
  cors({
    origin: [env.clientUrl, 'http://localhost:5173', 'http://127.0.0.1:5173'],
    credentials: true,
  })
);
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(activityAuditMiddleware);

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

app.get('/robots.txt', (_req, res) => {
  res.set('Cache-Control', 'public, max-age=300');
  return res.type('text/plain').send(buildRobotsTxt(env.publicSiteUrl));
});

app.get('/sitemap.xml', async (_req, res, next) => {
  try {
    const sitemap = await buildPublicSitemapXml(env.publicSiteUrl);
    if (!sitemap) {
      return res.status(503).type('text/plain').send('Set PUBLIC_SITE_URL to an HTTPS site origin to enable the sitemap.');
    }
    return res.set('Cache-Control', 'public, max-age=300').set('Content-Type', 'application/xml; charset=utf-8').send(sitemap);
  } catch (error) {
    return next(error);
  }
});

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

import express, { type Express } from 'express';
import { notFoundError } from '../shared/errors/ForgePilotError.ts';
import { createServiceContainer, type ServiceContainer } from './container.ts';
import {
  attachPreviewPrincipal,
  attachRequestContext,
  createRateLimiter,
  errorHandler,
} from './middleware/index.ts';
import { createApiV1Router } from './routes/apiV1.ts';

export function createApp(existingContainer?: ServiceContainer): {
  app: Express;
  container: ServiceContainer;
} {
  const container = existingContainer ?? createServiceContainer();
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });
  app.use('/api/v1/repositories/upload-zip', express.json({ limit: '22mb' }));
  app.use(express.json({ limit: '1mb' }));

  app.use(
    '/api',
    attachRequestContext(container.config, container.persistence.isEphemeral),
    createRateLimiter(container.config.rateLimitMaxPerMinute),
    attachPreviewPrincipal(container.config),
  );

  app.use('/api/v1', createApiV1Router(container));

  app.use('/api', (req, _res, next) => {
    next(notFoundError('API endpoint', req.originalUrl));
  });

  app.use(errorHandler);

  return { app, container };
}

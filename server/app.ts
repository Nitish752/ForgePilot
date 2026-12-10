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

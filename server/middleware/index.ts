import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import { ZodError, type ZodType } from 'zod';
import {
  ForgePilotError,
  validationError,
} from '../../shared/errors/ForgePilotError.ts';
import type { ApiMeta, Principal } from '../../shared/types/domain.ts';
import { PREVIEW_OWNER_ID } from '../adapters/persistence/MemoryPreviewAdapter.ts';
import type { ServerConfig } from '../config/env.ts';

declare global {
  namespace Express {
    interface Request {
      requestId: string;
      principal: Principal;
      apiMeta: ApiMeta;
    }
  }
}

export function attachRequestContext(
  config: ServerConfig,
  isEphemeralStorage: boolean,
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const incomingId = req.header('X-Request-Id');
    const safeId =
      incomingId && /^[a-zA-Z0-9_-]{4,64}$/.test(incomingId)
        ? incomingId
        : `req_${crypto.randomBytes(6).toString('hex')}`;

    req.requestId = safeId;
    req.apiMeta = {
      requestId: safeId,
      executionMode: config.executionMode,
      persistenceMode: config.persistenceMode,
      isEphemeralStorage,
    };

    res.setHeader('X-Request-Id', safeId);
    next();
  };
}

/**
 * Phase 1 Preview Principal middleware.
 * Clearly marks authMode as PREVIEW_UNAUTHENTICATED until Phase 2 Firebase Auth is approved.
 * Supports X-Test-Principal header ONLY when NODE_ENV === 'test' for RBAC/IDOR unit testing.
 */
export function attachPreviewPrincipal(config: ServerConfig) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const testUserHeader =
      config.nodeEnv === 'test' ? req.header('X-Test-Principal') : undefined;
    const userId =
      testUserHeader && /^[a-zA-Z0-9_-]{3,64}$/.test(testUserHeader)
        ? testUserHeader
        : PREVIEW_OWNER_ID;

    req.principal = {
      userId,
      displayName:
        userId === PREVIEW_OWNER_ID ? 'Preview Owner (Demo)' : `Test User (${userId})`,
      email:
        userId === PREVIEW_OWNER_ID
          ? 'preview-owner@forgepilot.local'
          : `${userId}@forgepilot.test`,
      role: 'OWNER',
      authMode: config.authMode,
    };
    next();
  };
}

/**
 * Lightweight fixed-window in-memory rate limiter for API routes.
 */
export function createRateLimiter(maxPerMinute: number) {
  const buckets = new Map<string, { count: number; resetAt: number }>();

  return (req: Request, res: Response, next: NextFunction): void => {
    const now = Date.now();
    if (buckets.size > 500) {
      for (const [bucketKey, bucket] of buckets) {
        if (now >= bucket.resetAt) {
          buckets.delete(bucketKey);
        }
      }
    }

    const key = req.ip || 'local';
    const entry = buckets.get(key);

    if (!entry || now >= entry.resetAt) {
      const resetAt = now + 60_000;
      buckets.set(key, { count: 1, resetAt });
      res.setHeader('X-RateLimit-Limit', String(maxPerMinute));
      res.setHeader('X-RateLimit-Remaining', String(Math.max(0, maxPerMinute - 1)));
      res.setHeader('X-RateLimit-Reset', String(Math.ceil(resetAt / 1000)));
      next();
      return;
    }

    if (entry.count >= maxPerMinute) {
      const retryAfterSec = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.setHeader('X-RateLimit-Limit', String(maxPerMinute));
      res.setHeader('X-RateLimit-Remaining', '0');
      res.setHeader('X-RateLimit-Reset', String(Math.ceil(entry.resetAt / 1000)));
      res.status(429).json({
        ok: false,
        error: {
          code: 'RATE_LIMITED',
          message: 'Too many requests. Please wait a moment and retry.',
        },
        meta: req.apiMeta,
      });
      return;
    }

    entry.count += 1;
    res.setHeader('X-RateLimit-Limit', String(maxPerMinute));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, maxPerMinute - entry.count)));
    res.setHeader('X-RateLimit-Reset', String(Math.ceil(entry.resetAt / 1000)));
    next();
  };
}

export function validateBody<T>(schema: ZodType<T>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      }));
      next(validationError('Request payload failed schema validation.', details));
      return;
    }
    req.body = result.data;
    next();
  };
}

export function sendSuccess<T>(
  req: Request,
  res: Response,
  data: T,
  statusCode = 200,
): void {
  res.status(statusCode).json({
    ok: true,
    data,
    meta: req.apiMeta,
  });
}

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  const meta: ApiMeta = req.apiMeta ?? {
    requestId: 'req_unknown',
    executionMode: 'DEMO',
    persistenceMode: 'MEMORY_PREVIEW',
    isEphemeralStorage: true,
  };

  if (err instanceof ForgePilotError) {
    res.status(err.statusCode).json({
      ok: false,
      error: {
        code: err.code,
        message: err.message,
        ...(err.details ? { details: err.details } : {}),
      },
      meta,
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      ok: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Request validation failed.',
        details: err.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
      },
      meta,
    });
    return;
  }

  // Handle malformed JSON body parser errors cleanly without leaking internals
  if (
    typeof err === 'object' &&
    err !== null &&
    'type' in err &&
    (err as { type?: string }).type === 'entity.parse.failed'
  ) {
    res.status(400).json({
      ok: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Malformed JSON request body.',
      },
      meta,
    });
    return;
  }

  res.status(500).json({
    ok: false,
    error: {
      code: 'INTERNAL_ERROR',
      message: 'An unexpected server error occurred.',
    },
    meta,
  });
}

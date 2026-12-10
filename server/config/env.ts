import type { AuthMode, ExecutionMode, PersistenceMode } from '../../shared/types/domain.ts';

export interface ServerConfig {
  port: number;
  nodeEnv: string;
  executionMode: ExecutionMode;
  persistenceMode: PersistenceMode;
  authMode: AuthMode;
  rateLimitMaxPerMinute: number;
}

export function loadServerConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  const rawPort = Number(env.PORT ?? '3000');
  const port = Number.isFinite(rawPort) && rawPort > 0 ? rawPort : 3000;

  // Phase 1 operates strictly in deterministic DEMO + MEMORY_PREVIEW mode.
  // Firebase (Phase 2) and external model providers (post-export) remain disabled until approved.
  const executionMode: ExecutionMode = 'DEMO';
  const persistenceMode: PersistenceMode = 'MEMORY_PREVIEW';
  const authMode: AuthMode = 'PREVIEW_UNAUTHENTICATED';

  const rawRate = Number(env.FORGEPILOT_RATE_LIMIT_PER_MIN ?? '120');
  const rateLimitMaxPerMinute =
    Number.isFinite(rawRate) && rawRate > 0 ? rawRate : 120;

  return {
    port,
    nodeEnv: env.NODE_ENV ?? 'development',
    executionMode,
    persistenceMode,
    authMode,
    rateLimitMaxPerMinute,
  };
}

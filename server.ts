import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { createApp } from './server/app.ts';

async function startServer(): Promise<void> {
  const { app, container } = createApp();
  const isProduction = container.config.nodeEnv === 'production';
  const distDir = path.resolve(process.cwd(), 'dist');

  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(container.config.port, '0.0.0.0', () => {
    console.log(
      `ForgePilot Control Plane listening on http://0.0.0.0:${container.config.port} [mode=${container.config.executionMode}, persistence=${container.config.persistenceMode}]`,
    );
  });
}

startServer().catch((err) => {
  console.error('Failed to start ForgePilot server:', err);
  process.exit(1);
});

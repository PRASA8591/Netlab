import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApiApp } from './src/server/apiApp';
import { isAdminSdkConfigured } from './src/server/firebaseAdmin';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = createApiApp({
    runtimeLabel: isProduction ? 'node-express-prod' : 'node-express-dev',
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*path}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `[PrasaTek NetLab] Server listening on http://localhost:${PORT} (Admin SDK configured: ${isAdminSdkConfigured()})`
    );
  });
}

startServer().catch((err) => {
  console.error('[PrasaTek NetLab] Fatal server startup error:', err);
  process.exit(1);
});

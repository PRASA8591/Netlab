import type { Request, Response } from 'express';
import { createApiApp } from '../src/server/apiApp';

const app = createApiApp({
  runtimeLabel: 'vercel-serverless',
});

export default function handler(req: Request, res: Response) {
  if (req.url && !req.url.startsWith('/api')) {
    req.url = `/api${req.url.startsWith('/') ? '' : '/'}${req.url}`;
  } else if (!req.url) {
    req.url = '/api/health';
  }
  return app(req, res);
}

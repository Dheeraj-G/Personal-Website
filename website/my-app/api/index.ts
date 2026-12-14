// Vercel serverless function wrapper for Express app
import type { VercelRequest, VercelResponse } from '@vercel/node';
import express, { type Express } from 'express';
import { registerRoutes } from '../server/routes.js';
import { safeErrors } from '../server/security.js';

let app: Express | null = null;

async function getApp(): Promise<Express> {
  if (app) {
    return app;
  }

  app = express();
  
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));

  await registerRoutes(app);

  // Errors never reveal internal details.
  app.use(safeErrors);

  return app;
}

export default async function handler(
  req: VercelRequest,
  res: VercelResponse
) {
  try {
    const expressApp = await getApp();
    expressApp(req, res);
  } catch (error) {
    console.error('Serverless function error:', error);
    if (!res.headersSent) {
      return res.status(500).json({ success: false, error: 'Something went wrong' });
    }
  }
}


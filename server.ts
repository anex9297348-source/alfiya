import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createAuthService } from './server/auth.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

function getClientKey(req: express.Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket.remoteAddress || 'unknown';
}

function extractBearerToken(req: express.Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  return token.length > 0 ? token : null;
}

async function startServer() {
  const app = express();
  const authService = createAuthService({
    overrideFilePath:
      process.env.AUTH_OVERRIDE_FILE && process.env.AUTH_OVERRIDE_FILE.trim().length > 0
        ? path.resolve(process.env.AUTH_OVERRIDE_FILE.trim())
        : path.resolve(__dirname, '.data', 'auth-override.json'),
  });

  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  app.post('/api/login', (req, res) => {
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const result = authService.login(password, getClientKey(req));
    if (!result.ok) {
      if (result.retryAfterSec) {
        res.setHeader('Retry-After', String(result.retryAfterSec));
      }
      return res.status(result.status).json({
        error: result.error,
        retryAfterSec: result.retryAfterSec,
      });
    }
    return res.status(200).json({
      token: result.token,
      expiresAt: result.expiresAt,
    });
  });

  app.get('/api/session', (req, res) => {
    const token = extractBearerToken(req);
    if (!token) {
      return res.status(401).json({ authenticated: false });
    }
    const payload = authService.verifyToken(token);
    if (!payload) {
      return res.status(401).json({ authenticated: false });
    }
    return res.status(200).json({
      authenticated: true,
      expiresAt: payload.exp,
    });
  });

  app.post('/api/logout', (req, res) => {
    const token = extractBearerToken(req);
    if (token) {
      authService.revokeToken(token);
    }
    return res.status(200).json({ ok: true });
  });

  app.post('/api/verify-unlock', (req, res) => {
    const password =
      typeof req.body?.password === 'string'
        ? req.body.password
        : typeof req.body?.code === 'string'
        ? req.body.code
        : '';
    const result = authService.verifyUnlockCode(password, getClientKey(req));
    if (!result.ok) {
      if (result.retryAfterSec) {
        res.setHeader('Retry-After', String(result.retryAfterSec));
      }
      return res.status(result.status).json({
        error: result.error,
        retryAfterSec: result.retryAfterSec,
      });
    }
    return res.status(200).json({ unlocked: true });
  });

  app.post('/api/change-password', (req, res) => {
    const currentPassword =
      typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword =
      typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    const result = authService.changePassword(
      currentPassword,
      newPassword,
      getClientKey(req),
    );
    if (!result.ok) {
      if (result.retryAfterSec) {
        res.setHeader('Retry-After', String(result.retryAfterSec));
      }
      return res.status(result.status).json({
        error: result.error,
        retryAfterSec: result.retryAfterSec,
      });
    }
    return res.status(200).json({ ok: true });
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Not found' });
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
    app.get('*', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Alfiya server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Alfiya server:', err);
  process.exit(1);
});

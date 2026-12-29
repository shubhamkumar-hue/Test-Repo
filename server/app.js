// The Express app, shared by the local server (server/index.js) and the Vercel Function (api/index.js).
import express from 'express';
import helmet from 'helmet';
import compression from 'compression';
import path from 'node:path';
import { config, razorpayEnabled, demoPaymentsEnabled, mailEnabled } from './config.js';
import { ensureSeeded } from './seed.js';
import { dbKind, dbError } from './db.js';
import { authOptional } from './auth.js';
import catalog from './routes/catalog.js';
import auth from './routes/auth.js';
import orders, { webhookRouter } from './routes/orders.js';
import admin from './routes/admin.js';

export const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", 'https://checkout.razorpay.com'],
      styleSrc: ["'self'", "'unsafe-inline'"],
      fontSrc: ["'self'"],
      imgSrc: ["'self'", 'data:', 'https://*.razorpay.com'],
      frameSrc: ['https://api.razorpay.com', 'https://checkout.razorpay.com'],
      connectSrc: ["'self'", 'https://api.razorpay.com', 'https://lumberjack.razorpay.com'],
    },
  },
}));
app.use(compression());

// Waits at most 4s for the database, so the storefront detects the API even on a slow cold start,
// and reports why the database could not start if it failed.
let startError = '';
app.get('/api/health', async (_req, res) => {
  const start = ensureSeeded().then(() => { startError = ''; }, (e) => {
    console.error('Database start failed', e);
    startError = String(e.message || e).replace(/postgres(ql)?:\/\/\S+/gi, '[database url]').slice(0, 200);
  });
  await Promise.race([start, new Promise((r) => setTimeout(r, 4000))]);
  const problem = dbError() || startError;
  res.set('Cache-Control', 'no-store').json({
    ok: true,
    db: problem ? 'error' : (dbKind() || 'starting'),
    ...(problem ? { dbProblem: problem } : {}),
    payments: razorpayEnabled() ? 'razorpay' : demoPaymentsEnabled() ? 'demo' : 'off',
    email: mailEnabled(),
  });
});

// Every API request waits until the database is connected, migrated and seeded
// (only slow on the first request of a fresh serverless instance).
app.use('/api', (req, res, next) => ensureSeeded().then(() => next(), next));
app.use('/api', (req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });

app.use('/api/webhooks', webhookRouter); // raw body, before the JSON parser
app.use(express.json({ limit: '100kb' }));
app.use('/api', authOptional);

app.use('/api', catalog);
app.use('/api/auth', auth);
app.use('/api', orders);
app.use('/api/admin', admin);
app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));

// Locally the same server also serves the storefront. On Vercel the CDN serves dist/ instead.
app.use('/shared', express.static(path.join(config.root, 'shared'), { maxAge: '1h' }));
app.use(express.static(path.join(config.root, 'public'), { maxAge: '1h', extensions: ['html'] }));

// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  const status = err.status || err.statusCode || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 ? 'Something went wrong. Please try again.' : err.message });
});

import express from 'express';
import helmet from 'helmet';
import compression from 'compression';
import path from 'node:path';
import { config, razorpayEnabled } from './config.js';
import { seed } from './seed.js';
import { authOptional } from './auth.js';
import catalog from './routes/catalog.js';
import auth from './routes/auth.js';
import orders, { webhookRouter } from './routes/orders.js';
import admin from './routes/admin.js';

seed();

export const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", 'https://checkout.razorpay.com'],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com'],
      imgSrc: ["'self'", 'data:'],
      frameSrc: ['https://api.razorpay.com', 'https://checkout.razorpay.com'],
      connectSrc: ["'self'", 'https://lumberjack.razorpay.com'],
    },
  },
}));
app.use(compression());

app.use('/api/webhooks', webhookRouter); // raw body, before JSON parser
app.use(express.json({ limit: '100kb' }));
app.use('/api', authOptional);

app.get('/api/health', (_req, res) => res.json({ ok: true, payments: razorpayEnabled() ? 'razorpay' : 'demo' }));
app.use('/api', catalog);
app.use('/api/auth', auth);
app.use('/api', orders);
app.use('/api/admin', admin);
app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));

app.use('/shared', express.static(path.join(config.root, 'shared'), { maxAge: '1h' }));
app.use(express.static(path.join(config.root, 'public'), { maxAge: '1h', extensions: ['html'] }));

// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 ? 'Something went wrong. Please try again.' : err.message });
});

if (process.argv[1] && path.resolve(process.argv[1]) === path.join(config.root, 'server', 'index.js')) {
  app.listen(config.port, () => {
    console.log(`${config.storeName} running on http://localhost:${config.port} (payments: ${razorpayEnabled() ? 'Razorpay' : 'demo mode'})`);
  });
}

import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const env = process.env;
const production = env.NODE_ENV === 'production' || Boolean(env.VERCEL_ENV);

if (!env.JWT_SECRET && production) {
  throw new Error('JWT_SECRET must be set in production (Vercel: Settings → Environment Variables).');
}

// Neon's Vercel integration names its variables after the prefix chosen when connecting,
// so take the first known name, then any *_URL variable that holds a postgres:// address.
function findDatabaseUrl() {
  const known = ['DATABASE_URL', 'POSTGRES_URL', 'NEON_DATABASE_URL', 'POSTGRES_PRISMA_URL',
    'DATABASE_URL_UNPOOLED', 'POSTGRES_URL_NON_POOLING'];
  for (const k of known) if (env[k]) return env[k];
  for (const [k, v] of Object.entries(env)) {
    if (/_URL$/.test(k) && /^postgres(ql)?:\/\//.test(v || '')) return v;
  }
  return '';
}

// Public address of the storefront, used in emails (password reset, order links).
// Never taken from the request Host header, which a caller controls.
const siteUrl = (env.SITE_URL
  || (env.VERCEL_PROJECT_PRODUCTION_URL && `https://${env.VERCEL_PROJECT_PRODUCTION_URL}`)
  || `http://localhost:${env.PORT || 3000}`).replace(/\/+$/, '');

export const config = {
  root,
  production,
  port: Number(env.PORT || 3000),
  // Postgres (Neon on Vercel). Without it the server uses PGlite, an embedded Postgres, on disk.
  databaseUrl: findDatabaseUrl(),
  pgliteDir: env.PGLITE_DIR || path.join(root, 'data', 'pg'),
  jwtSecret: env.JWT_SECRET || crypto.randomBytes(32).toString('hex'),
  tokenTtlDays: 30,
  // Unpaid online orders give their stock back after this long.
  holdMinutes: Number(env.ORDER_HOLD_MINUTES || 60),
  siteUrl,
  razorpay: {
    keyId: env.RAZORPAY_KEY_ID || '',
    keySecret: env.RAZORPAY_KEY_SECRET || '',
    webhookSecret: env.RAZORPAY_WEBHOOK_SECRET || '',
  },
  admin: {
    email: (env.ADMIN_EMAIL || 'admin@khetsekitchentak.in').toLowerCase(),
    // In production the admin account is only created when ADMIN_PASSWORD is set.
    password: env.ADMIN_PASSWORD || (production ? '' : 'ChangeMe@123'),
  },
  mail: {
    resendKey: env.RESEND_API_KEY || '',
    from: env.MAIL_FROM || '',
  },
  storeName: 'Khet se Kitchen Tak',
};

export const razorpayEnabled = () => Boolean(config.razorpay.keyId && config.razorpay.keySecret);
// Demo payments are for trying the flow locally. They are never offered on a production deployment.
export const demoPaymentsEnabled = () => !razorpayEnabled() && !config.production;
export const mailEnabled = () => Boolean(config.mail.resendKey && config.mail.from);

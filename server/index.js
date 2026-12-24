// Local / Docker entry point: serves the API and the storefront on one port.
import { app } from './app.js';
import { config, razorpayEnabled } from './config.js';
import { ensureSeeded } from './seed.js';
import { dbKind } from './db.js';

await ensureSeeded();
app.listen(config.port, () => {
  console.log(`${config.storeName} running on http://localhost:${config.port}`);
  console.log(`  database: ${dbKind() === 'postgres' ? 'Postgres (DATABASE_URL)' : `PGlite at ${config.pgliteDir}`}`);
  console.log(`  payments: ${razorpayEnabled() ? 'Razorpay' : 'demo mode (set RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET for real payments)'}`);
});

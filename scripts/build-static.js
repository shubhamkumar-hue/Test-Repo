// Copies the storefront and admin into dist/ for Vercel's CDN. The API runs separately as a
// Vercel Function (api/index.js). If the API cannot be reached, the storefront still works in
// a browser-only preview mode using the bundled catalog and localStorage.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'dist');
fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(path.join(root, 'public'), out, { recursive: true });
fs.cpSync(path.join(root, 'shared'), path.join(out, 'shared'), { recursive: true });
console.log(`Storefront written to ${out}`);

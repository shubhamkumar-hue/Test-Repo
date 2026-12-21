// Builds a backend-free copy of the storefront into dist/ (used for the hosted preview).
// The storefront detects there is no API and falls back to the bundled catalog + localStorage.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'dist');
fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(path.join(root, 'public'), out, { recursive: true, filter: (src) => !src.endsWith('admin.html') && !src.includes(`${path.sep}admin.`) });
fs.cpSync(path.join(root, 'shared'), path.join(out, 'shared'), { recursive: true });
console.log(`Static preview written to ${out}`);

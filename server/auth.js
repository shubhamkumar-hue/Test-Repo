import crypto from 'node:crypto';
import { config } from './config.js';
import { get } from './db.js';

// Passwords: scrypt with per-user salt.
export function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(pw, salt, 64);
  return `scrypt$${salt.toString('hex')}$${hash.toString('hex')}`;
}

export function verifyPassword(pw, stored) {
  const [, saltHex, hashHex] = String(stored).split('$');
  if (!saltHex || !hashHex) return false;
  const hash = crypto.scryptSync(pw, Buffer.from(saltHex, 'hex'), 64);
  return crypto.timingSafeEqual(hash, Buffer.from(hashHex, 'hex'));
}

// Tokens: compact HS256 JWT.
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const sign = (data) => crypto.createHmac('sha256', config.jwtSecret).update(data).digest('base64url');

export function issueToken(user) {
  const now = Math.floor(Date.now() / 1000);
  // pwd: a fingerprint of the password hash, so changing the password signs out old sessions.
  const body = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: user.id, role: user.role, pwd: pwdStamp(user), iat: now, exp: now + config.tokenTtlDays * 86400 })}`;
  return `${body}.${sign(body)}`;
}

const pwdStamp = (u) => crypto.createHash('sha256').update(String(u.password_hash)).digest('base64url').slice(0, 12);

export function readToken(token) {
  const parts = String(token || '').split('.');
  if (parts.length !== 3) return null;
  const expected = sign(`${parts[0]}.${parts[1]}`);
  if (expected.length !== parts[2].length || !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(parts[2]))) return null;
  try {
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString());
    if (payload.exp < Date.now() / 1000) return null;
    return payload;
  } catch {
    return null;
  }
}

export const publicUser = (u) => u && { id: u.id, name: u.name, email: u.email, phone: u.phone, role: u.role };

// Attaches req.user when a valid bearer token is present.
export async function authOptional(req, _res, next) {
  try {
    const h = req.headers.authorization || '';
    const payload = h.startsWith('Bearer ') ? readToken(h.slice(7)) : null;
    if (payload) {
      const u = await get('SELECT * FROM users WHERE id = $1', [payload.sub]);
      if (u && payload.pwd === pwdStamp(u)) req.user = publicUser(u);
    }
    next();
  } catch (e) { next(e); }
}

export function requireUser(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Please log in to continue.' });
  next();
}

export function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') return res.status(403).json({ error: 'Admin access only.' });
  next();
}

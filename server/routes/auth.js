import { Router } from 'express';
import crypto from 'node:crypto';
import rateLimit from 'express-rate-limit';
import { get, all, query, tx } from '../db.js';
import { hashPassword, verifyPassword, issueToken, publicUser, requireUser } from '../auth.js';
import { config, mailEnabled } from '../config.js';
import { passwordResetEmail } from '../mail.js';

const r = Router();
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false });
const resetLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 5, standardHeaders: true, legacyHeaders: false });
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);

r.post('/register', limiter, wrap(async (req, res) => {
  const name = String(req.body?.name || '').trim().slice(0, 80);
  const email = String(req.body?.email || '').trim().toLowerCase().slice(0, 120);
  const phone = String(req.body?.phone || '').replace(/\D/g, '').slice(-10);
  const password = String(req.body?.password || '');
  if (name.length < 2) return res.status(400).json({ error: 'Please tell us your name.' });
  if (!EMAIL.test(email)) return res.status(400).json({ error: 'Please enter a valid email.' });
  if (phone && !/^[6-9]\d{9}$/.test(phone)) return res.status(400).json({ error: 'Please enter a valid 10-digit mobile number, or leave it empty.' });
  if (password.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters.' });
  const user = await get(`INSERT INTO users (name, email, phone, password_hash) VALUES ($1,$2,$3,$4)
    ON CONFLICT (email) DO NOTHING RETURNING *`, [name, email, phone || null, hashPassword(password)]);
  if (!user) return res.status(409).json({ error: 'An account with this email already exists. Try logging in.' });
  // Guest orders are not attached by email: the address is unverified, so that would expose
  // someone else's orders to whoever registers with their email.
  res.status(201).json({ token: issueToken(user), user: publicUser(user) });
}));

r.post('/login', limiter, wrap(async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const user = await get('SELECT * FROM users WHERE email = $1', [email]);
  if (!user || !verifyPassword(String(req.body?.password || ''), user.password_hash)) {
    return res.status(401).json({ error: 'Email or password is incorrect.' });
  }
  res.json({ token: issueToken(user), user: publicUser(user) });
}));

r.get('/me', requireUser, (req, res) => res.json({ user: req.user }));

r.patch('/me', requireUser, wrap(async (req, res) => {
  const name = String(req.body?.name ?? req.user.name).trim().slice(0, 80);
  const phone = String(req.body?.phone ?? req.user.phone ?? '').replace(/\D/g, '').slice(-10);
  if (name.length < 2) return res.status(400).json({ error: 'Please tell us your name.' });
  if (phone && !/^[6-9]\d{9}$/.test(phone)) return res.status(400).json({ error: 'Please enter a valid 10-digit mobile number.' });
  const u = await get('UPDATE users SET name = $1, phone = $2 WHERE id = $3 RETURNING *', [name, phone || null, req.user.id]);
  res.json({ user: publicUser(u) });
}));

r.post('/password', requireUser, limiter, wrap(async (req, res) => {
  const u = await get('SELECT * FROM users WHERE id = $1', [req.user.id]);
  if (!verifyPassword(String(req.body?.current || ''), u.password_hash)) return res.status(400).json({ error: 'Your current password is not right.' });
  const next = String(req.body?.password || '');
  if (next.length < 8) return res.status(400).json({ error: 'New password must be at least 8 characters.' });
  const updated = await get('UPDATE users SET password_hash = $1 WHERE id = $2 RETURNING *', [hashPassword(next), u.id]);
  // Old tokens stop working; hand back a fresh one for this browser.
  res.json({ token: issueToken(updated), user: publicUser(updated) });
}));

const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');

// Always answers the same way, so it cannot be used to find out which emails have accounts.
r.post('/forgot', resetLimiter, wrap(async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const user = EMAIL.test(email) && await get('SELECT * FROM users WHERE email = $1', [email]);
  if (user && mailEnabled()) {
    const token = crypto.randomBytes(32).toString('base64url');
    await query("DELETE FROM password_resets WHERE user_id = $1 OR expires_at < now()", [user.id]);
    await query("INSERT INTO password_resets (token_hash, user_id, expires_at) VALUES ($1, $2, now() + interval '30 minutes')", [sha(token), user.id]);
    await passwordResetEmail(user, `${config.siteUrl}/#/reset/${token}`);
  }
  res.json({ ok: true, emailEnabled: mailEnabled() });
}));

r.post('/reset', resetLimiter, wrap(async (req, res) => {
  const password = String(req.body?.password || '');
  if (password.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters.' });
  const user = await tx(async (c) => {
    const row = await c.get(`UPDATE password_resets SET used = TRUE
      WHERE token_hash = $1 AND used = FALSE AND expires_at > now() RETURNING user_id`, [sha(String(req.body?.token || ''))]);
    if (!row) return null;
    return c.get('UPDATE users SET password_hash = $1 WHERE id = $2 RETURNING *', [hashPassword(password), row.user_id]);
  });
  if (!user) return res.status(400).json({ error: 'This reset link has expired or was already used. Please ask for a new one.' });
  res.json({ token: issueToken(user), user: publicUser(user) });
}));

r.get('/addresses', requireUser, wrap(async (req, res) => {
  const rows = await all('SELECT id, data FROM addresses WHERE user_id = $1 ORDER BY id DESC LIMIT 10', [req.user.id]);
  res.json(rows.map((a) => ({ id: a.id, ...a.data })));
}));

r.delete('/addresses/:id', requireUser, wrap(async (req, res) => {
  await query('DELETE FROM addresses WHERE id = $1 AND user_id = $2', [Number(req.params.id) || 0, req.user.id]);
  res.json({ ok: true });
}));

export default r;

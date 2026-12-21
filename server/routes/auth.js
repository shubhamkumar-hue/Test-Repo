import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { db } from '../db.js';
import { hashPassword, verifyPassword, issueToken, publicUser, requireUser } from '../auth.js';

const r = Router();
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false });

r.post('/register', limiter, (req, res) => {
  const name = String(req.body?.name || '').trim();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const phone = String(req.body?.phone || '').replace(/\D/g, '').slice(-10);
  const password = String(req.body?.password || '');
  if (name.length < 2) return res.status(400).json({ error: 'Please tell us your name.' });
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return res.status(400).json({ error: 'Please enter a valid email.' });
  if (password.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters.' });
  if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) return res.status(409).json({ error: 'An account with this email already exists.' });
  const info = db.prepare('INSERT INTO users (name, email, phone, password_hash) VALUES (?,?,?,?)').run(name, email, phone || null, hashPassword(password));
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ token: issueToken(user), user: publicUser(user) });
});

r.post('/login', limiter, (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!user || !verifyPassword(String(req.body?.password || ''), user.password_hash)) {
    return res.status(401).json({ error: 'Email or password is incorrect.' });
  }
  res.json({ token: issueToken(user), user: publicUser(user) });
});

r.get('/me', requireUser, (req, res) => res.json({ user: req.user }));

r.get('/addresses', requireUser, (req, res) => {
  const rows = db.prepare('SELECT id, data FROM addresses WHERE user_id = ? ORDER BY id DESC').all(req.user.id);
  res.json(rows.map((a) => ({ id: a.id, ...JSON.parse(a.data) })));
});

export default r;

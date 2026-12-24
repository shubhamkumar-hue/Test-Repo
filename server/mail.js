// Transactional email through Resend's HTTP API. Turned on by RESEND_API_KEY + MAIL_FROM;
// without them every send is a no-op, so nothing else depends on email working.
import { config, mailEnabled } from './config.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;

async function send(to, subject, html) {
  if (!mailEnabled()) return false;
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${config.mail.resendKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: config.mail.from, to: [to], subject, html }),
      signal: AbortSignal.timeout(5000),
    });
    if (!r.ok) console.error('Email failed', r.status, await r.text());
    return r.ok;
  } catch (e) {
    console.error('Email failed', e.message);
    return false;
  }
}

const shell = (body) => `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#2b2b2b">
  <h2 style="color:#2F4A3A;margin-bottom:4px">${esc(config.storeName)}</h2>${body}
  <p style="color:#888;font-size:12px;margin-top:28px">You are receiving this because you placed an order or asked for it at ${esc(config.siteUrl)}.</p></div>`;

const trackLink = (o) => `${config.siteUrl}/#/track?order=${encodeURIComponent(o.number)}`;

const items = (o) => `<table style="width:100%;border-collapse:collapse;margin:12px 0">${o.items.map((l) =>
  `<tr><td style="padding:6px 0;border-bottom:1px solid #eee">${esc(l.name)} (${esc(l.label)}) × ${l.qty}</td><td style="text-align:right;border-bottom:1px solid #eee">${inr(l.price * l.qty)}</td></tr>`).join('')}
  <tr><td style="padding-top:8px"><b>Total</b></td><td style="text-align:right;padding-top:8px"><b>${inr(o.totals.total)}</b></td></tr></table>`;

const STATUS_LINE = {
  confirmed: 'is confirmed. We are getting it ready.',
  packed: 'is packed and waiting for the courier.',
  shipped: 'is on its way!',
  delivered: 'has been delivered. Enjoy!',
  cancelled: 'has been cancelled. If you paid online, the refund goes back to your payment method within 5 to 7 working days.',
};

export function orderPlacedEmail(o) {
  const paid = o.paymentStatus === 'paid' || o.paymentMethod === 'cod';
  return send(o.email, `Order ${o.number} ${paid ? 'confirmed' : 'received'}`, shell(`
    <p>Namaste ${esc(o.address?.name?.split(' ')[0] || '')},</p>
    <p>Thank you for your order <b>${esc(o.number)}</b>. ${o.paymentMethod === 'cod' ? 'Please keep cash ready at delivery.' : paid ? 'Your payment was received.' : 'We are waiting for your payment.'}</p>
    ${items(o)}
    <p><a href="${esc(trackLink(o))}" style="background:#2F4A3A;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none">Track your order</a></p>`));
}

export function orderStatusEmail(o) {
  const line = STATUS_LINE[o.status];
  if (!line) return Promise.resolve(false);
  const s = o.shipment;
  return send(o.email, `Order ${o.number}: ${o.status}`, shell(`
    <p>Your order <b>${esc(o.number)}</b> ${line}</p>
    ${o.status === 'shipped' && s ? `<p>Courier: <b>${esc(s.courier || '')}</b><br>AWB / tracking number: <b>${esc(s.awb || '')}</b>${s.trackingUrl ? `<br><a href="${esc(s.trackingUrl)}">Track with the courier</a>` : ''}</p>` : ''}
    <p><a href="${esc(trackLink(o))}">See your order</a></p>`));
}

export function passwordResetEmail(user, link) {
  return send(user.email, 'Reset your password', shell(`
    <p>Namaste ${esc(user.name.split(' ')[0])},</p>
    <p>Someone (hopefully you) asked to reset the password for your account. This link works for 30 minutes:</p>
    <p><a href="${esc(link)}" style="background:#2F4A3A;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none">Choose a new password</a></p>
    <p style="color:#666">If you did not ask for this, ignore this email. Your password stays the same.</p>`));
}

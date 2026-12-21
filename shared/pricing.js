// Cart pricing rules shared by the server (authoritative) and the browser (preview).
// lines: [{ sku, name, label, price, mrp, qty }]
export function computeTotals(lines, { coupon = null, payment = 'online', shipping }) {
  const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const mrpTotal = lines.reduce((s, l) => s + (l.mrp || l.price) * l.qty, 0);

  let discount = 0;
  let couponApplied = null;
  let couponError = null;
  if (coupon) {
    if (subtotal < (coupon.minSubtotal || 0)) {
      couponError = `Add items worth ₹${coupon.minSubtotal - subtotal} more to use ${coupon.code}`;
    } else {
      discount = coupon.type === 'percent' ? Math.round((subtotal * coupon.value) / 100) : coupon.value;
      discount = Math.min(discount, subtotal);
      couponApplied = coupon.code;
    }
  }

  const afterDiscount = subtotal - discount;
  const shippingFee = lines.length === 0 || afterDiscount >= shipping.freeAbove ? 0 : shipping.fee;
  const codFee = payment === 'cod' && lines.length ? shipping.codFee : 0;
  const total = afterDiscount + shippingFee + codFee;
  // Prices are GST inclusive. Food items here fall under 5% GST; shown for the invoice.
  const gstIncluded = Math.round(total - total / 1.05);

  return {
    subtotal, mrpTotal, savings: mrpTotal - subtotal + discount,
    discount, couponApplied, couponError,
    shippingFee, codFee, total, gstIncluded,
    freeShippingGap: Math.max(0, shipping.freeAbove - afterDiscount),
    codAllowed: total <= shipping.codMax,
  };
}

// Rule-based delivery estimate from an Indian PIN code.
export function pincodeInfo(pin) {
  if (!/^[1-8][0-9]{5}$/.test(String(pin))) return { valid: false, serviceable: false };
  const zone = Number(String(pin)[0]);
  // 1-2: North, 3-4: West, 5-6: South, 7-8: East/North-East (8 = Bihar/Jharkhand)
  const days = { 1: 3, 2: 3, 3: 4, 4: 4, 5: 5, 6: 5, 7: 6, 8: 4 }[zone];
  const region = { 1: 'North India', 2: 'North India', 3: 'West India', 4: 'West India', 5: 'South India', 6: 'South India', 7: 'East & North-East India', 8: 'East India' }[zone];
  return { valid: true, serviceable: true, region, minDays: days, maxDays: days + 2, cod: zone !== 7 || Number(String(pin).slice(0, 2)) < 79 };
}

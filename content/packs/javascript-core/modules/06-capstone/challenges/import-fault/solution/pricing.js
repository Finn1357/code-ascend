// Order totals in credits. Codes: NEON10 = 10 % off, GLITCH5 = 5 credits off (never below 0).
const CODES = { NEON10: { percent: 10 }, GLITCH5: { minus: 5 } };

export function subtotal(items) {
  return items.reduce((sum, item) => sum + item.price * item.qty, 0);
}

export function total(sum, code) {
  const rule = CODES[code];
  if (!rule) return sum;
  const reduced = rule.percent ? sum * (1 - rule.percent / 100) : sum - rule.minus;
  return Math.max(0, Math.round(reduced * 100) / 100);
}

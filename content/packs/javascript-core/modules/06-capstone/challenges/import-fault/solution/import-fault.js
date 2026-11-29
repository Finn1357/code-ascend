// IMPORT FAULT — repaired: every import matches an export.
import formatPrice from './format.js';
import { subtotal, total } from './pricing.js';

export function checkout(items, code) {
  const count = `${items.length} item${items.length === 1 ? '' : 's'}`;
  return `${count} · ${formatPrice(total(subtotal(items), code))}`;
}

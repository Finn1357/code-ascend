// CARGO ROUTER — main file. It loads manifest.js and pricing.js from the same folder.
const { parseManifest } = require('./manifest');
const { shippingCost, totalCost } = require('./pricing');

// The item with the highest weight (the first one on a tie), or null for an empty list.
function heaviest(items) {
  let best = null;
  for (const item of items) {
    if (best === null || item.weight > best.weight) best = item;
  }
  return best;
}

// { count, total, heaviest } for a manifest text.
function quote(text) {
  const items = parseManifest(text);
  const top = heaviest(items);
  return { count: items.length, total: totalCost(items), heaviest: top === null ? null : top.id };
}

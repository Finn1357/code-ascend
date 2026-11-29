const RATES = { A: 2, B: 3, C: 5 };

// Credits for one item: weight × rate of its zone. Unknown zones are an error, never a silent zero.
function shippingCost(item) {
  const rate = RATES[item.zone];
  if (rate === undefined) throw new Error(`Unknown zone ${item.zone}`);
  return item.weight * rate;
}

function totalCost(items) {
  return items.reduce((sum, item) => sum + shippingCost(item), 0);
}

module.exports = { shippingCost, totalCost };

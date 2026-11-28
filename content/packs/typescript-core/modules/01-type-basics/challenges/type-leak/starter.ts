// MISSION: TYPE LEAK
// Battery readings arrive as text, e.g. [' 5', '7 '] → 12.
// The monitor reports "057" instead. The type checker already knows why — read its error.
//
// parseCharge(raw)  → the reading as a number ('  5 ' → 5)
// totalCharge(raws) → the sum of all readings

function parseCharge(raw: string): number {
  return raw.trim();
}

function totalCharge(raws: string[]): number {
  let total = 0;
  for (const raw of raws) {
    total += parseCharge(raw);
  }
  return total;
}

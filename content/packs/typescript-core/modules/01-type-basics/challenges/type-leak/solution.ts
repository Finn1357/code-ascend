function parseCharge(raw: string): number {
  return Number(raw.trim());
}

function totalCharge(raws: string[]): number {
  let total = 0;
  for (const raw of raws) {
    total += parseCharge(raw);
  }
  return total;
}

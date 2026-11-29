// FORGOTTEN AWAIT — repaired.

const warehouse = { A: 12, B: 7, C: 30 };

function countCrates(bay) {
  return new Promise((resolve) => setTimeout(() => resolve(warehouse[bay] ?? 0), 5));
}

async function inventory(bays) {
  let total = 0;
  for (const bay of bays) {
    total += await countCrates(bay);
  }
  return total;
}

async function report(bays) {
  const total = await inventory(bays);
  return `${bays.length} bays · ${total} crates`;
}

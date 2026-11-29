// FORGOTTEN AWAIT — the nightly report says 0 crates, and sometimes the wrong total.

const warehouse = { A: 12, B: 7, C: 30 };

function countCrates(bay) {
  return new Promise((resolve) => setTimeout(() => resolve(warehouse[bay] ?? 0), 5));
}

async function inventory(bays) {
  let total = 0;
  bays.forEach(async (bay) => {
    total += await countCrates(bay);
  });
  return total;
}

async function report(bays) {
  const total = inventory(bays);
  return `${bays.length} bays · ${total} crates`;
}

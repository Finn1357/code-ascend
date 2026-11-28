function countActive(signals) {
  let count = 0;
  for (const signal of signals) {
    if (signal.status === 'active') {
      count += 1;
    }
  }
  return count;
}

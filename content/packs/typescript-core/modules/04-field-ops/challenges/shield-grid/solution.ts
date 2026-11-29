const panel = (id: string, charge: number, online = true): Panel => ({ id, charge, online });

test('averages the online panels', () => {
  assert.equal(averageCharge([panel('a', 40), panel('b', 60)]), 50);
});

test('offline panels do not count', () => {
  assert.equal(averageCharge([panel('a', 40), panel('b', 0, false)]), 40);
});

test('nothing online gives 0', () => {
  assert.equal(averageCharge([]), 0);
  assert.equal(averageCharge([panel('a', 80, false)]), 0);
});

test('the average is rounded down', () => {
  assert.equal(averageCharge([panel('a', 10), panel('b', 15)]), 12);
});

test('each threshold belongs to the higher status', () => {
  assert.equal(chargeStatus(19), 'critical');
  assert.equal(chargeStatus(20), 'low');
  assert.equal(chargeStatus(49), 'low');
  assert.equal(chargeStatus(50), 'stable');
});

test('only online panels need a recharge', () => {
  const grid = [panel('a', 10), panel('b', 5, false), panel('c', 90)];
  assert.deepEqual(needsRecharge(grid, 30), ['a']);
});

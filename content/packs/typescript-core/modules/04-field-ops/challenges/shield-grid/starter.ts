// The code under test is in grid.ts next to this file. Its functions and the Panel type are available here.
// Register a test with test('name', () => { ... }) and check results with assert
// (strict: assert.equal(actual, expected), assert.deepEqual for arrays and objects).
// Your tests are type-checked too: every Panel needs an id, a charge and online.

const panel = (id: string, charge: number, online = true): Panel => ({ id, charge, online });

test('averages the online panels', () => {
  assert.equal(averageCharge([panel('a', 40), panel('b', 60)]), 50);
});

// Add more tests below. Good tests check the edges: offline panels, a grid with nothing online,
// averages that are not whole numbers, the exact thresholds 20 and 50 ...

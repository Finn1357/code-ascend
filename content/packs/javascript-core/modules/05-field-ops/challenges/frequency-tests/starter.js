// The code under test is in radio.js next to this file. Its functions are available here.
// Register a test with test('name', () => { ... }) and check results with assert
// (strict: assert.equal(actual, expected), assert.deepEqual for arrays and objects).

test('accepts a frequency inside the band', () => {
  assert.equal(isValidFrequency(100), true);
});

// Add more tests below. Good tests check the edges: both ends of the band,
// input that is not a number, an empty list, two signals with the same strength ...

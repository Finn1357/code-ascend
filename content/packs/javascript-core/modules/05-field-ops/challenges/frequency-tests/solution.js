test('accepts a frequency inside the band', () => {
  assert.equal(isValidFrequency(100), true);
});

test('both ends of the band are valid', () => {
  assert.equal(isValidFrequency(88), true);
  assert.equal(isValidFrequency(108), true);
});

test('text is not a frequency', () => {
  assert.equal(isValidFrequency('100'), false);
});

test('an empty list has no strongest signal', () => {
  assert.equal(strongest([]), null);
});

test('the first signal wins a tie', () => {
  const result = strongest([
    { id: 'a', strength: 5 },
    { id: 'b', strength: 5 },
  ]);
  assert.equal(result.id, 'a');
});

function isAuthorized(pin, expectedPin) {
  return pin === expectedPin;
}

function countFailures(attempts) {
  let failures = 0;
  for (const attempt of attempts) {
    if (attempt === 0) {
      failures++;
    }
  }
  return failures;
}

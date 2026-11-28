// MISSION: LOOSE EQUALITY
// The door controller lets people in who should stay out.
//
// isAuthorized(pin, expectedPin) → true only if pin is exactly the expected number.
//   A text pin like '451' or an empty input must be rejected.
//
// countFailures(attempts) → how many attempts are the number 0
//   (the scanner sends 0 for a failed scan). '' and '0' are noise, not failures.

function isAuthorized(pin, expectedPin) {
  return pin == expectedPin;
}

function countFailures(attempts) {
  let failures = 0;
  for (const attempt of attempts) {
    if (attempt == 0) {
      failures++;
    }
  }
  return failures;
}

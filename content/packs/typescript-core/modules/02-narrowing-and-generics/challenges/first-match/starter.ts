// MISSION: FIRST MATCH
// Two generic helpers. The type parameter T must flow from the input to the result.

/** firstMatch([3, 8, 12], (n) => n > 5) → 8 — undefined when nothing matches */
function firstMatch<T>(items: T[], predicate: (item: T) => boolean): T | undefined {
  // your code here
  return undefined;
}

/** groupBy(['ada', 'lin', 'al'], (s) => s[0]) → { a: ['ada', 'al'], l: ['lin'] } */
function groupBy<T>(items: T[], key: (item: T) => string): Record<string, T[]> {
  // your code here
  return {};
}

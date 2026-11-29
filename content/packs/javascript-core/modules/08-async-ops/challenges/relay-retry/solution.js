/** Calls task() until it resolves, at most `attempts` times. Returns { value, tries }; rethrows the last error. */
async function withRetry(task, attempts) {
  let lastError;
  for (let tries = 1; tries <= attempts; tries++) {
    try {
      const value = await task();
      return { value, tries };
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}

/** Runs all tasks at the same time and reports { ok: [values in task order], failed: count }. */
async function sweep(tasks) {
  const results = await Promise.allSettled(tasks.map((task) => task()));
  return {
    ok: results.filter((r) => r.status === 'fulfilled').map((r) => r.value),
    failed: results.filter((r) => r.status === 'rejected').length,
  };
}

/** Shape of the JSON written by the trusted harnesses (runtime/python/ascend_harness.py, runtime/node/ascend_harness.cjs). */

export interface HarnessError {
  type: string;
  message: string;
  line?: number | null;
  traceback: string;
}

export interface HarnessTestResult {
  id: string;
  status: 'passed' | 'failed' | 'error' | 'timeout' | 'not-run';
  call?: string;
  expected?: string;
  actual?: string;
  message?: string;
  stdout?: string;
  error?: HarnessError;
  durationMs?: number;
  slow?: boolean;
  outputTruncated?: boolean;
}

export interface HarnessRuleResult {
  rule: string;
  passed: boolean;
  line?: number | null;
  message: string;
}

export interface HarnessSyntax {
  type: string;
  message: string;
  line?: number | null;
  column?: number | null;
  text: string;
}

export interface HarnessRun {
  stdout: string;
  error?: HarnessError | null;
  durationMs: number;
  timedOut?: boolean;
  outputTruncated?: boolean;
  exitCode?: unknown;
}

export interface HarnessResult {
  version: number;
  python?: string;
  node?: string;
  status: 'ok' | 'syntax-error' | 'harness-error';
  complete: boolean;
  tests: HarnessTestResult[];
  quality: HarnessRuleResult[];
  bonus: (HarnessRuleResult & { id: string })[];
  currentTest: string | null;
  /** mutation mode: names of the learner's test functions found when loading against the reference */
  testFunctions?: string[];
  syntax?: HarnessSyntax;
  run?: HarnessRun;
  harnessError?: string;
}

/** What the executor returns: the parsed harness result plus process-level facts. */
export interface ExecutionOutcome {
  result: HarnessResult | null;
  timedOut: boolean;
  cancelled: boolean;
  truncated: boolean;
  durationMs: number;
  /** process-level problem (could not start, crashed, no result file) */
  failure?: string;
  stderr?: string;
}

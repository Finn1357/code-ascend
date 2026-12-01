/**
 * Mission/Challenge engine: turns real harness output into an Evaluation.
 * Boss HP and stage progress are derived from real test results only.
 */
import type { LanguageId } from '../content/languages';
import type { CodeChallenge, QualityRule, TestCase } from '../content/schema';
import type { ExecutionOutcome, HarnessTestResult } from '../execution/harnessTypes';
import type { StageView, TestDescriptor, TestResultView, TestRunView } from '../../shared/viewModels';

export interface Evaluation {
  challengeId: string;
  status: TestRunView['status'];
  passed: number;
  total: number;
  durationMs: number;
  tests: TestResultView[];
  quality: TestRunView['quality'];
  qualityPassed: boolean;
  bonuses: TestRunView['bonuses'];
  stages: StageView[];
  hp?: { max: number; remaining: number };
  syntax?: TestRunView['syntax'];
  solved: boolean;
  message?: string;
  /** first line in the learner's file that caused an error (for diagnostics) */
  errorLine?: number;
  errorMessage?: string;
}

function stageTests(challenge: CodeChallenge, stageId: string): TestCase[] {
  return challenge.tests.filter((t) => t.stage === stageId);
}

/** Message for a crash of the trusted test runner itself — with the first line of the cause, so it can be reported. */
export function harnessFailure(detail: string | undefined): string {
  const lines = (detail ?? '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const cause = lines.find((l) => /error|exception/i.test(l)) ?? lines[0];
  return `The test runner failed${cause ? ` (${cause.slice(0, 160)})` : ''}. This is a CODE//ASCEND bug, not yours — please report it.`;
}

/** The checks of a test-writing mission: the reference first, then one per mutant. */
export function mutationChecks(challenge: CodeChallenge): TestDescriptor[] {
  const mutation = challenge.mutation;
  if (!mutation) return [];
  let hiddenNo = 0;
  return [
    { id: 'reference', name: 'Your tests pass on the correct implementation', hidden: false },
    ...mutation.mutants.map((m) => ({
      id: `mutant:${m.id}`,
      name: m.hidden ? `Hidden mutant ${++hiddenNo}` : `Catches: ${m.title}`,
      hidden: m.hidden,
    })),
  ];
}

export function minTestsRule(minTests: number): string {
  return `Write at least ${minTests} test${minTests === 1 ? '' : 's'}`;
}

function evaluateMutation(challenge: CodeChallenge, outcome: ExecutionOutcome): Evaluation {
  const mutation = challenge.mutation!;
  const checks = mutationChecks(challenge);
  const base: Evaluation = {
    challengeId: challenge.id,
    status: 'error',
    passed: 0,
    total: checks.length,
    durationMs: outcome.durationMs,
    tests: checks.map((c) => ({ ...c, status: 'not-run' })),
    quality: [],
    qualityPassed: false,
    bonuses: challenge.bonus.map((b) => ({ id: b.id, title: b.title, passed: false, xp: b.xp })),
    stages: [],
    solved: false,
  };
  const result = outcome.result;
  if (!result) return { ...base, status: outcome.timedOut ? 'timeout' : 'error', message: outcome.failure ?? 'No result.' };
  if (result.status === 'syntax-error' && result.syntax) {
    return {
      ...base,
      status: 'syntax-error',
      syntax: result.syntax,
      message: `${result.syntax.type}: ${result.syntax.message}`,
      ...(result.syntax.line ? { errorLine: result.syntax.line } : {}),
      errorMessage: `${result.syntax.type}: ${result.syntax.message}`,
    };
  }
  if (result.status === 'harness-error') return { ...base, status: 'error', message: harnessFailure(result.harnessError) };

  const byId = new Map<string, HarnessTestResult>(result.tests.map((t) => [t.id, t]));
  const hints = new Map(mutation.mutants.map((m) => [`mutant:${m.id}`, m.hint]));
  const tests: TestResultView[] = checks.map((check) => {
    const r = byId.get(check.id);
    const view: TestResultView = { id: check.id, name: check.name, hidden: check.hidden, status: r?.status ?? 'not-run' };
    if (r?.message !== undefined) view.message = r.message;
    if (r?.error) view.error = { ...r.error };
    if (r?.durationMs !== undefined) view.durationMs = r.durationMs;
    const hint = hints.get(check.id);
    if (hint && view.status !== 'passed') view.hint = hint;
    return view;
  });
  const count = result.testFunctions?.length ?? 0;
  const quality = [
    { rule: 'min-tests', passed: count >= mutation.minTests, message: `${minTestsRule(mutation.minTests)} (found ${count})`, line: null },
    ...result.quality.map((q) => ({ rule: q.rule, passed: q.passed, message: q.message, line: q.line ?? null })),
  ];
  const qualityPassed = quality.every((q) => q.passed);
  const passed = tests.filter((t) => t.status === 'passed').length;
  const solved = passed === tests.length && qualityPassed;
  const bonusResults = new Map(result.bonus.map((b) => [b.id, b.passed]));
  const reference = tests[0];
  const firstError = reference?.error?.line ? reference : undefined;
  return {
    ...base,
    status: solved ? 'passed' : 'failed',
    passed,
    tests,
    quality,
    qualityPassed,
    bonuses: challenge.bonus.map((b) => ({ id: b.id, title: b.title, xp: b.xp, passed: solved && bonusResults.get(b.id) === true })),
    solved,
    ...(firstError?.error?.line ? { errorLine: firstError.error.line, errorMessage: `${firstError.error.type}: ${firstError.error.message}` } : {}),
    ...(!solved && passed === tests.length && !qualityPassed ? { message: 'Every check passes, but some required code-quality checks do not.' } : {}),
  };
}

export function evaluate(challenge: CodeChallenge, outcome: ExecutionOutcome): Evaluation {
  if (challenge.mutation) return evaluateMutation(challenge, outcome);
  const base: Evaluation = {
    challengeId: challenge.id,
    status: 'error',
    passed: 0,
    total: challenge.tests.length,
    durationMs: outcome.durationMs,
    tests: challenge.tests.map((t) => ({ id: t.id, name: t.name, hidden: t.hidden, ...(t.stage ? { stage: t.stage } : {}), status: 'not-run' })),
    quality: [],
    qualityPassed: false,
    bonuses: challenge.bonus.map((b) => ({ id: b.id, title: b.title, passed: false, xp: b.xp })),
    stages: challenge.stages.map((s) => ({
      id: s.id,
      title: s.title,
      briefing: s.briefing,
      passed: 0,
      total: stageTests(challenge, s.id).length,
      cleared: false,
      locked: false,
    })),
    solved: false,
  };
  const result = outcome.result;
  if (!result) {
    return { ...base, status: outcome.timedOut ? 'timeout' : 'error', message: outcome.failure ?? 'No result.' };
  }
  if (result.status === 'syntax-error' && result.syntax) {
    return {
      ...base,
      status: 'syntax-error',
      syntax: result.syntax,
      message: `${result.syntax.type}: ${result.syntax.message}`,
      ...(result.syntax.line ? { errorLine: result.syntax.line } : {}),
      errorMessage: `${result.syntax.type}: ${result.syntax.message}`,
    };
  }
  if (result.status === 'harness-error') {
    return { ...base, status: 'error', message: harnessFailure(result.harnessError) };
  }

  const byId = new Map<string, HarnessTestResult>(result.tests.map((t) => [t.id, t]));
  let tests: TestResultView[] = challenge.tests.map((test) => {
    const r = byId.get(test.id);
    const view: TestResultView = {
      id: test.id,
      name: test.name,
      hidden: test.hidden,
      ...(test.stage ? { stage: test.stage } : {}),
      status: r?.status ?? 'not-run',
    };
    if (r) {
      if (r.call !== undefined) view.call = r.call;
      if (r.expected !== undefined) view.expected = r.expected;
      if (r.actual !== undefined) view.actual = r.actual;
      if (r.message !== undefined) view.message = r.message;
      if (r.stdout !== undefined) view.stdout = r.stdout;
      if (r.error) view.error = { ...r.error };
      if (r.durationMs !== undefined) view.durationMs = r.durationMs;
    }
    if (test.hint && view.status !== 'passed') view.hint = test.hint;
    return view;
  });

  // Stages
  let stages = base.stages.map((stage) => {
    const ids = new Set(stageTests(challenge, stage.id).map((t) => t.id));
    const passed = tests.filter((t) => ids.has(t.id) && t.status === 'passed').length;
    return { ...stage, passed, cleared: passed === stage.total && stage.total > 0 };
  });
  if (challenge.sequential) {
    const firstOpen = stages.findIndex((s) => !s.cleared);
    if (firstOpen >= 0) {
      const lockedIds = new Set(stages.slice(firstOpen + 1).map((s) => s.id));
      stages = stages.map((s, i) => (i > firstOpen ? { ...s, locked: true, passed: 0, cleared: false } : s));
      tests = tests.map((t) =>
        t.stage && lockedIds.has(t.stage) ? { id: t.id, name: t.name, hidden: t.hidden, stage: t.stage, status: 'locked' } : t,
      );
    }
  }

  const passed = tests.filter((t) => t.status === 'passed').length;
  const quality = result.quality.map((q) => ({ rule: q.rule, passed: q.passed, message: q.message, line: q.line ?? null }));
  const qualityPassed = quality.every((q) => q.passed);
  const solved = passed === tests.length && tests.length > 0 && qualityPassed;
  const bonusResults = new Map(result.bonus.map((b) => [b.id, b.passed]));
  const bonuses = challenge.bonus.map((b) => ({ id: b.id, title: b.title, xp: b.xp, passed: solved && bonusResults.get(b.id) === true }));

  let hp: Evaluation['hp'];
  if (challenge.boss) {
    let totalWeight = 0;
    let failingWeight = 0;
    for (const stage of challenge.stages) {
      const stageTestIds = stageTests(challenge, stage.id).map((t) => t.id);
      const per = stageTestIds.length ? stage.weight / stageTestIds.length : 0;
      for (const id of stageTestIds) {
        totalWeight += per;
        if (tests.find((t) => t.id === id)?.status !== 'passed') failingWeight += per;
      }
    }
    const max = challenge.boss.hp;
    hp = { max, remaining: totalWeight ? Math.round((failingWeight / totalWeight) * max) : max };
  }

  const firstError = tests.find((t) => t.error?.line);
  const timedOut = tests.some((t) => t.status === 'timeout');
  return {
    ...base,
    status: solved ? 'passed' : timedOut ? 'timeout' : 'failed',
    passed,
    tests,
    quality,
    qualityPassed,
    bonuses,
    stages,
    ...(hp ? { hp } : {}),
    solved,
    ...(firstError?.error?.line ? { errorLine: firstError.error.line, errorMessage: `${firstError.error.type}: ${firstError.error.message}` } : {}),
    ...(!solved && passed === tests.length && !qualityPassed ? { message: 'All tests pass, but some required code-quality checks do not.' } : {}),
  };
}

/**
 * Nightmare trials show only how many checks pass: every test becomes an anonymous hidden check
 * (no names, inputs, expected values or hints) and runtime-error lines are not marked in the editor.
 * Syntax errors and required quality checks stay visible — they are about the code, not the tests.
 */
export function concealForNightmare(evaluation: Evaluation): Evaluation {
  const tests = evaluation.tests.map(
    (t, i): TestResultView => ({ id: t.id, name: `Check ${i + 1}`, hidden: true, ...(t.stage ? { stage: t.stage } : {}), status: t.status }),
  );
  const { errorLine, errorMessage, ...rest } = evaluation;
  return { ...rest, tests, ...(evaluation.syntax && errorLine ? { errorLine, errorMessage: errorMessage ?? '' } : {}) };
}

/** Removes hidden-test internals before the result leaves the host. */
export function toRunView(evaluation: Evaluation, newlySolved: boolean): TestRunView {
  const tests = evaluation.tests.map((t): TestResultView => {
    if (!t.hidden) return t;
    const safe: TestResultView = { id: t.id, name: t.name, hidden: true, status: t.status };
    if (t.stage) safe.stage = t.stage;
    if (t.hint) safe.hint = t.hint;
    if (t.durationMs !== undefined) safe.durationMs = t.durationMs;
    if (t.status === 'timeout' || t.status === 'error') safe.message = t.status === 'timeout' ? 'Timed out.' : 'Raised an error.';
    if (t.status === 'failed') safe.message = t.id.startsWith('mutant:') ? 'Survived — every test still passes on this broken version.' : 'Wrong result for a hidden case.';
    return safe;
  });
  return {
    challengeId: evaluation.challengeId,
    status: evaluation.status,
    passed: evaluation.passed,
    total: evaluation.total,
    durationMs: evaluation.durationMs,
    tests,
    quality: evaluation.quality,
    bonuses: evaluation.bonuses,
    stages: evaluation.stages,
    ...(evaluation.hp ? { hp: evaluation.hp } : {}),
    ...(evaluation.syntax ? { syntax: evaluation.syntax } : {}),
    solved: evaluation.solved,
    newlySolved,
    ...(evaluation.message ? { message: evaluation.message } : {}),
  };
}

/** Single-quoted string literal, as both Python's repr and Node's inspect show it. */
function quoteString(value: string): string {
  return `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n')}'`;
}

function pyRepr(value: unknown): string {
  if (value === null || value === undefined) return 'None';
  if (value === true) return 'True';
  if (value === false) return 'False';
  if (typeof value === 'string') return quoteString(value);
  if (Array.isArray(value)) return `[${value.map(pyRepr).join(', ')}]`;
  if (typeof value === 'object') {
    return `{${Object.entries(value as Record<string, unknown>)
      .map(([k, v]) => `${pyRepr(k)}: ${pyRepr(v)}`)
      .join(', ')}}`;
  }
  return String(value);
}

const JS_IDENTIFIER = /^[A-Za-z_$][\w$]*$/;

/** Close to how Node's util.inspect shows JSON-like values. */
function jsRepr(value: unknown): string {
  if (value === null) return 'null';
  if (value === undefined) return 'undefined';
  if (typeof value === 'string') return quoteString(value);
  if (Array.isArray(value)) return `[${value.map(jsRepr).join(', ')}]`;
  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>);
    if (entries.length === 0) return '{}';
    return `{ ${entries.map(([k, v]) => `${JS_IDENTIFIER.test(k) ? k : jsRepr(k)}: ${jsRepr(v)}`).join(', ')} }`;
  }
  return String(value);
}

/** Java-style literals for the test preview: "text", List.of(…), Map.of(…). */
function javaRepr(value: unknown): string {
  if (value === null || value === undefined) return 'null';
  if (typeof value === 'string') return JSON.stringify(value);
  if (Array.isArray(value)) return `List.of(${value.map(javaRepr).join(', ')})`;
  if (typeof value === 'object') {
    return `Map.of(${Object.entries(value as Record<string, unknown>)
      .map(([k, v]) => `${JSON.stringify(k)}, ${javaRepr(v)}`)
      .join(', ')})`;
  }
  return String(value);
}

function truncate(text: string, max = 140): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

/** Short preview of a visible test for the briefing ("decode('x') → 'y'"), in the mission's language. */
export function describeTest(test: TestCase, language: LanguageId = 'python'): TestDescriptor {
  const descriptor: TestDescriptor = { id: test.id, name: test.name, hidden: test.hidden, ...(test.stage ? { stage: test.stage } : {}) };
  if (test.hidden) return descriptor;
  const repr = language === 'python' ? pyRepr : language === 'java' ? javaRepr : jsRepr;
  const raises = language === 'python' ? 'raises' : 'throws';
  switch (test.kind) {
    case 'call': {
      const args = [...test.args.map(repr), ...Object.entries(test.kwargs).map(([k, v]) => `${k}=${repr(v)}`)].join(', ');
      descriptor.preview = truncate(`${test.function}(${args}) → ${repr(test.expected)}`);
      break;
    }
    case 'expr':
      descriptor.preview = truncate(`${test.expr} → ${repr(test.expected)}`);
      break;
    case 'raises':
      descriptor.preview = truncate(
        `${test.function ? `${test.function}(${test.args.map(repr).join(', ')})` : test.expr ?? ''} → ${raises} ${test.exception}`,
      );
      break;
    case 'stdout':
      descriptor.preview = truncate(`input ${repr(test.stdin ?? '')} → prints ${repr(test.expected)}`);
      break;
  }
  return descriptor;
}

export function describeRule(rule: QualityRule): string {
  if (rule.message) return rule.message;
  switch (rule.rule) {
    case 'forbid-node':
      return `Do not use \`${rule.node}\``;
    case 'require-node':
      return `Use \`${rule.node}\``;
    case 'forbid-call':
      return `Do not call \`${rule.name}()\``;
    case 'require-call':
      return `Call \`${rule.name}()\``;
    case 'require-function':
      return `Define a function \`${rule.name}\``;
    case 'require-export':
      return `Export \`${rule.name}\` from the main file`;
    case 'max-function-lines':
      return `Functions${rule.function ? ` (${rule.function})` : ''} stay within ${rule.max} lines`;
    case 'max-nesting':
      return `Block nesting depth at most ${rule.max}`;
    case 'no-bare-except':
      return 'No bare `except:`';
    case 'no-var':
      return 'No `var` — use `const` / `let`';
    case 'strict-equality':
      return 'Compare with `===` / `!==` only';
    case 'no-empty-catch':
      return 'No empty `catch` blocks';
    case 'no-any':
      return 'No `any` types';
  }
}

#!/usr/bin/env node
/**
 * CODE//ASCEND test harness for JavaScript (Node.js >= 18).
 *
 * Trusted component shipped with the extension (never with content). It executes a declarative
 * JSON test spec against a learner's script and writes a structured JSON result file — the same
 * spec and result format as runtime/python/ascend_harness.py. Results are written incrementally
 * so the extension can attribute a hard timeout to the test that was running.
 *
 * Static checks (syntax pre-check, quality rules) run in the extension host (src/core/analysis);
 * this file only executes code.
 *
 * Usage:
 *   node --max-old-space-size=512 ascend_harness.cjs --spec spec.json --out result.json
 *
 * Isolation model (see SECURITY.md): the security boundary is the separate process (minimal
 * environment, no NODE_OPTIONS, timeout, output cap, optional Docker). `node:vm` contexts are used
 * for per-test state isolation and per-test timeouts, not as a security sandbox.
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const util = require('node:util');
const { createRequire } = require('node:module');
const { performance } = require('node:perf_hooks');

const HARNESS_VERSION = 1;
const DEFAULT_TEST_TIMEOUT_MS = 2500;
const IDENT_PATH = /^[A-Za-z_$][\w$]*(\.[A-Za-z_$][\w$]*)*$/;

// --------------------------------------------------------------------------- output

class OutputLimitExceeded extends Error {
  constructor(limit) {
    super(`Output limit exceeded (${limit.toLocaleString('en-US')} characters). Is something printing in an endless loop?`);
    this.name = 'OutputLimitExceeded';
  }
}

class ExitSignal extends Error {
  constructor(code) {
    super(`process.exit(${code})`);
    this.name = 'ExitSignal';
    this.code = code;
  }
}

class CappedWriter {
  constructor(limit) {
    this.parts = [];
    this.size = 0;
    this.limit = limit;
    this.hardLimit = Math.max(limit * 25, 200000);
    this.truncated = false;
    /** set once the hard limit is hit — learner code cannot "catch" its way out of it */
    this.exceeded = false;
  }

  write(text) {
    const value = String(text);
    if (this.exceeded) throw new OutputLimitExceeded(this.hardLimit);
    const previous = this.size;
    this.size += value.length;
    if (this.size > this.hardLimit) {
      this.exceeded = true;
      throw new OutputLimitExceeded(this.hardLimit);
    }
    if (this.size <= this.limit) this.parts.push(value);
    else {
      const remaining = this.limit - previous;
      if (remaining > 0) this.parts.push(value.slice(0, remaining));
      this.truncated = true;
    }
    return true;
  }

  value() {
    return this.parts.join('');
  }
}

function makeConsole(writer) {
  let indent = '';
  // Same formatting as Node's own console.log on a non-TTY stream, so predicted output matches real Node.
  const format = (args) => util.format(...args);
  const print = (...args) => {
    const text = format(args);
    writer.write(indent ? text.split('\n').map((l) => indent + l).join('\n') + '\n' : text + '\n');
  };
  const counts = new Map();
  const timers = new Map();
  return {
    log: print,
    info: print,
    warn: print,
    error: print,
    debug: print,
    trace: print,
    dir: (value) => print(util.inspect(value, { colors: false })),
    table: (value) => print(value),
    assert: (condition, ...args) => {
      if (!condition) print('Assertion failed' + (args.length ? ': ' + format(args) : ''));
    },
    count: (label = 'default') => {
      const n = (counts.get(label) || 0) + 1;
      counts.set(label, n);
      print(`${label}: ${n}`);
    },
    countReset: (label = 'default') => counts.delete(label),
    time: (label = 'default') => timers.set(label, performance.now()),
    timeEnd: (label = 'default') => {
      const start = timers.get(label);
      if (start !== undefined) print(`${label}: ${(performance.now() - start).toFixed(3)}ms`);
      timers.delete(label);
    },
    group: (...args) => {
      if (args.length) print(...args);
      indent += '  ';
    },
    groupEnd: () => {
      indent = indent.slice(2);
    },
  };
}

// --------------------------------------------------------------------------- sandbox context

/** Tracks timers created by learner code so they can be awaited and cleaned up per test. */
class TimerTracker {
  constructor() {
    this.active = new Set();
  }

  api() {
    const track = (create, clear) => {
      const active = this.active;
      return {
        set(callback, ms, ...args) {
          const wrapped = (...a) => {
            if (create === setTimeout) active.delete(handle);
            if (typeof callback === 'function') callback(...a);
          };
          const handle = create(wrapped, ms, ...args);
          active.add(handle);
          return handle;
        },
        clear(handle) {
          active.delete(handle);
          clear(handle);
        },
      };
    };
    const timeout = track(setTimeout, clearTimeout);
    const interval = track(setInterval, clearInterval);
    return {
      setTimeout: timeout.set,
      clearTimeout: timeout.clear,
      setInterval: interval.set,
      clearInterval: interval.clear,
    };
  }

  clearAll() {
    for (const handle of this.active) {
      clearTimeout(handle);
      clearInterval(handle);
    }
    this.active.clear();
  }
}

function sameDir(a, b) {
  const norm = (p) => (process.platform === 'win32' ? path.resolve(p).toLowerCase() : path.resolve(p));
  return norm(a) === norm(b);
}

/**
 * Multi-file missions: `require('./frames')` loads a sibling file of the mission folder *inside the
 * learner context* (same realm, same console capture, same timeout as the calling code). Only files
 * in the mission folder can be loaded this way; everything else goes to Node's normal require.
 */
function makeRequire(solutionPath, stdinText, ctx) {
  const realRequire = createRequire(solutionPath);
  const missionDir = path.dirname(path.resolve(solutionPath));
  const local = new Map();
  const loadLocal = (id, req) => {
    let file = path.resolve(missionDir, id);
    if (!fs.existsSync(file) && fs.existsSync(`${file}.js`)) file = `${file}.js`;
    if (!sameDir(path.dirname(file), missionDir)) throw new Error(`require('${id}'): only files in the mission folder can be loaded`);
    if (!fs.existsSync(file)) throw new Error(`Cannot find module '${id}' in the mission folder`);
    // A symbolic link inside the mission folder must not lead out of it: compare the real locations.
    if (!sameDir(path.dirname(fs.realpathSync(file)), fs.realpathSync(missionDir))) {
      throw new Error(`require('${id}'): only files in the mission folder can be loaded`);
    }
    const key = path.resolve(file);
    const cached = local.get(key);
    if (cached) return cached.exports;
    const mod = { exports: {} };
    local.set(key, mod);
    const source = fs.readFileSync(file, 'utf8');
    const wrapper = vm.runInContext(`(function (module, exports, require, __filename, __dirname) {${source}\n})`, ctx, { filename: file });
    wrapper.call(mod.exports, mod, mod.exports, req, file, missionDir);
    return mod.exports;
  };
  const readStdin = (encoding) => (encoding ? stdinText : Buffer.from(stdinText, 'utf8'));
  const fsShim = {
    ...fs,
    readFileSync(file, options) {
      if (file === 0 || file === '/dev/stdin') {
        const encoding = typeof options === 'string' ? options : options && options.encoding;
        return readStdin(encoding);
      }
      return fs.readFileSync(file, options);
    },
  };
  const req = (id) => {
    if (id === 'fs' || id === 'node:fs') return fsShim;
    if (ctx && typeof id === 'string' && (id.startsWith('./') || id.startsWith('../'))) return loadLocal(id, req);
    return realRequire(id);
  };
  req.resolve = realRequire.resolve;
  return req;
}

function makeProcess(writer, solutionPath) {
  const stream = { write: (text) => writer.write(text), isTTY: false };
  return {
    argv: [process.execPath, solutionPath],
    env: {},
    platform: process.platform,
    version: process.version,
    versions: process.versions,
    exitCode: undefined,
    exit(code = 0) {
      throw new ExitSignal(code);
    },
    stdout: stream,
    stderr: stream,
    hrtime: process.hrtime,
    nextTick: process.nextTick,
    cwd: () => path.dirname(solutionPath),
    memoryUsage: process.memoryUsage,
    uptime: process.uptime,
  };
}

function createContext(solutionPath, writer, stdinText, timers) {
  const moduleObject = { exports: {} };
  const sandbox = {
    console: makeConsole(writer),
    ...timers.api(),
    setImmediate,
    clearImmediate,
    queueMicrotask,
    structuredClone,
    URL,
    URLSearchParams,
    TextEncoder,
    TextDecoder,
    AbortController,
    Buffer,
    performance,
    module: moduleObject,
    exports: moduleObject.exports,
    __filename: solutionPath,
    __dirname: path.dirname(solutionPath),
    process: makeProcess(writer, solutionPath),
  };
  const ctx = vm.createContext(sandbox, { name: 'solution', codeGeneration: { strings: true, wasm: false } });
  ctx.require = makeRequire(solutionPath, stdinText, ctx);
  return ctx;
}

// --------------------------------------------------------------------------- errors

function sameFile(a, b) {
  if (!a || !b) return false;
  const norm = (p) => (process.platform === 'win32' ? path.resolve(p).toLowerCase() : path.resolve(p));
  try {
    return norm(a) === norm(b);
  } catch {
    return false;
  }
}

function errorName(err) {
  if (err && typeof err === 'object') {
    if (typeof err.name === 'string' && err.name) return err.name;
    if (err.constructor && err.constructor.name) return err.constructor.name;
  }
  return typeof err === 'object' && err !== null ? 'Error' : `thrown ${typeof err}`;
}

function errorMessage(err) {
  if (err && typeof err === 'object' && 'message' in err) return String(err.message);
  return util.inspect(err, { depth: 2, breakLength: Infinity });
}

const FRAME = /^\s*at (?:(.*?) \()?(.+?):(\d+):(\d+)\)?$/;

/** Stack frames in the learner's files: the main file and (multi-file missions) its siblings in the mission folder. */
function ownFrames(err, solutionPath) {
  const stack = err && typeof err === 'object' && typeof err.stack === 'string' ? err.stack : '';
  const missionDir = path.dirname(path.resolve(solutionPath));
  const frames = [];
  for (const line of stack.split('\n')) {
    const m = FRAME.exec(line);
    if (!m) continue;
    const main = sameFile(m[2], solutionPath);
    if (main || (path.isAbsolute(m[2]) && sameDir(path.dirname(m[2]), missionDir))) {
      frames.push({ name: m[1] || '<top level>', line: Number(m[3]), file: main ? null : m[2] });
    }
  }
  return frames;
}

function sourceLine(frame, sourceLines) {
  if (!frame.file) return sourceLines[frame.line - 1];
  try {
    return fs.readFileSync(frame.file, 'utf8').split(/\r?\n/)[frame.line - 1];
  } catch {
    return undefined;
  }
}

function describeError(err, solutionPath, sourceLines) {
  const type = errorName(err);
  let message = errorMessage(err);
  const frames = ownFrames(err, solutionPath);
  // `line` drives the editor diagnostic of the main file, so it only uses frames in that file
  const mainFrame = frames.find((f) => !f.file);
  const line = mainFrame ? mainFrame.line : null;
  if (type === 'RangeError' && /Maximum call stack size exceeded/.test(message)) {
    message = 'Maximum call stack size exceeded — is there a base case that is never reached?';
  } else if (type === 'ReferenceError' && / is not defined$/.test(message)) {
    message = `${message} — check the spelling and that it is declared before it is used`;
  } else if (type === 'TypeError' && /Assignment to constant variable/.test(message)) {
    message = 'Assignment to constant variable — a `const` cannot be reassigned. Use `let` if the value must change.';
  }
  const rendered = [];
  for (const frame of frames.slice(0, 8).reverse()) {
    rendered.push(`  ${frame.file ? `${path.basename(frame.file)}, ` : ''}line ${frame.line}, in ${frame.name}`);
    const text = sourceLine(frame, sourceLines);
    if (text && text.trim()) rendered.push(`    ${text.trim()}`);
  }
  let traceback = rendered.length ? `Stack (your code, most recent call last):\n${rendered.join('\n')}\n` : '';
  traceback += `${type}: ${message}`;
  return { type, message, line, traceback };
}

function isTimeoutError(err) {
  return !!err && typeof err === 'object' && err.code === 'ERR_SCRIPT_EXECUTION_TIMEOUT';
}

function exceptionMatches(err, expected) {
  if (!err || typeof err !== 'object') return expected === 'Error' ? false : errorName(err) === expected;
  if (errorName(err) === expected) return true;
  let proto = Object.getPrototypeOf(err);
  while (proto) {
    const ctor = proto.constructor;
    if (ctor && ctor.name === expected) return true;
    proto = Object.getPrototypeOf(proto);
  }
  return false;
}

// --------------------------------------------------------------------------- comparison

function shortRepr(value, limit = 600) {
  let text;
  try {
    text = util.inspect(value, { depth: 5, breakLength: Infinity, maxArrayLength: 100, maxStringLength: 600, colors: false });
  } catch (err) {
    text = `<unrepresentable: ${err}>`;
  }
  return text.length > limit ? text.slice(0, limit - 3) + '...' : text;
}

function tag(value) {
  return Object.prototype.toString.call(value);
}

function canonical(value) {
  return JSON.stringify(value, (_key, v) => {
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      const sorted = {};
      for (const k of Object.keys(v).sort()) sorted[k] = v[k];
      return sorted;
    }
    return v;
  });
}

/** Converts learner values into JSON-like data: Set → sorted array, Map → object, Date → ISO string. */
function normalize(value, seen = new Set()) {
  if (value === null || typeof value !== 'object') return value;
  if (seen.has(value)) return '[Circular]';
  seen.add(value);
  try {
    if (Array.isArray(value)) return value.map((v) => normalize(v, seen));
    const t = tag(value);
    if (t === '[object Set]') {
      const items = [...value].map((v) => normalize(v, seen));
      return items.sort((a, b) => (canonical(a) < canonical(b) ? -1 : canonical(a) > canonical(b) ? 1 : 0));
    }
    if (t === '[object Map]') {
      const out = {};
      for (const [k, v] of value) out[String(k)] = normalize(v, seen);
      return out;
    }
    if (t === '[object Date]') return Number.isNaN(value.getTime()) ? 'Invalid Date' : value.toISOString();
    const out = {};
    for (const key of Object.keys(value)) {
      const v = value[key];
      if (v !== undefined && typeof v !== 'function') out[key] = normalize(v, seen);
    }
    return out;
  } finally {
    seen.delete(value);
  }
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function strictEqual(actual, expected) {
  if (expected === null) return actual === null;
  if (typeof expected === 'number') return typeof actual === 'number' && (actual === expected || (Number.isNaN(actual) && Number.isNaN(expected)));
  if (typeof expected === 'string' || typeof expected === 'boolean') return actual === expected;
  if (Array.isArray(expected)) {
    return Array.isArray(actual) && actual.length === expected.length && expected.every((e, i) => strictEqual(actual[i], e));
  }
  if (isPlainObject(expected)) {
    if (!isPlainObject(actual)) return false;
    const ka = Object.keys(actual).sort();
    const ke = Object.keys(expected).sort();
    return ka.length === ke.length && ka.every((k, i) => k === ke[i]) && ke.every((k) => strictEqual(actual[k], expected[k]));
  }
  return actual === expected;
}

function approxEqual(actual, expected, tolerance) {
  if (typeof expected === 'number' && typeof actual === 'number') {
    const diff = Math.abs(actual - expected);
    return diff <= Math.max(tolerance, tolerance * Math.max(Math.abs(actual), Math.abs(expected)));
  }
  if (Array.isArray(expected)) {
    return Array.isArray(actual) && actual.length === expected.length && expected.every((e, i) => approxEqual(actual[i], e, tolerance));
  }
  if (isPlainObject(expected)) {
    if (!isPlainObject(actual)) return false;
    const ka = Object.keys(actual).sort();
    const ke = Object.keys(expected).sort();
    return ka.length === ke.length && ka.every((k, i) => k === ke[i]) && ke.every((k) => approxEqual(actual[k], expected[k], tolerance));
  }
  return strictEqual(actual, expected);
}

function normalizeText(text) {
  const lines = String(text).replace(/\r\n?/g, '\n').split('\n').map((l) => l.replace(/\s+$/, ''));
  while (lines.length && lines[lines.length - 1] === '') lines.pop();
  return lines.join('\n');
}

function valuesMatch(raw, expected, mode, tolerance) {
  const actual = normalize(raw);
  if (mode === 'approx') return approxEqual(actual, expected, tolerance);
  if (mode === 'unordered') {
    if (Array.isArray(actual) && Array.isArray(expected)) {
      const a = actual.map(canonical).sort();
      const e = expected.map(canonical).sort();
      return a.length === e.length && a.every((v, i) => v === e[i]);
    }
    return strictEqual(actual, expected);
  }
  if (mode === 'text') return typeof raw === 'string' && typeof expected === 'string' && normalizeText(raw) === normalizeText(expected);
  return strictEqual(actual, expected);
}

// --------------------------------------------------------------------------- execution helpers

function isThenable(value) {
  return value !== null && (typeof value === 'object' || typeof value === 'function') && typeof value.then === 'function';
}

class AsyncTimeout extends Error {}

function withDeadline(promise, ms) {
  let timer;
  return Promise.race([
    Promise.resolve(promise),
    new Promise((_resolve, reject) => {
      timer = setTimeout(() => reject(new AsyncTimeout()), Math.max(1, ms));
    }),
  ]).finally(() => clearTimeout(timer));
}

/** Lets pending learner timers and promise chains finish (programs with setTimeout etc.). */
async function drain(timers, deadline) {
  for (;;) {
    await new Promise((resolve) => setImmediate(resolve));
    if (timers.active.size === 0) {
      await new Promise((resolve) => setImmediate(resolve));
      if (timers.active.size === 0) return true;
    }
    if (performance.now() > deadline) return false;
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
}

/** Collects errors thrown asynchronously (timer callbacks, unhandled rejections) during a test. */
const asyncFailures = [];
process.on('uncaughtException', (err) => {
  asyncFailures.push(err);
});
process.on('unhandledRejection', (reason) => {
  asyncFailures.push(reason);
});

function describeCall(test) {
  const kind = test.kind;
  if (kind === 'call' || (kind === 'raises' && test.function)) {
    return `${test.function}(${(test.args || []).map((a) => shortRepr(a, 120)).join(', ')})`;
  }
  if (kind === 'expr' || kind === 'raises') {
    return (test.setup ? String(test.setup).trim() + '\n' : '') + String(test.expr || '');
  }
  if (kind === 'stdout') {
    const stdin = test.stdin || '';
    return 'node solution.js' + (stdin ? `  (input: ${shortRepr(stdin, 120)})` : '');
  }
  return kind || '?';
}

class MissingFunction extends Error {}

/** Evaluates the code under test inside the context. Returns the (awaited) value. */
async function evaluateTarget(ctx, test, timeoutMs, deadline) {
  let value;
  if (test.function) {
    const name = String(test.function);
    if (!IDENT_PATH.test(name)) throw new MissingFunction(`\`${name}\` is not a valid function name.`);
    const kind = vm.runInContext(`(() => { try { return typeof ${name}; } catch { return 'undefined'; } })()`, ctx, { timeout: timeoutMs });
    let callee = name;
    if (kind !== 'function') {
      const exported = vm.runInContext(`typeof module.exports === 'object' && module.exports !== null ? typeof module.exports[${JSON.stringify(name)}] : 'undefined'`, ctx, {
        timeout: timeoutMs,
      });
      if (exported === 'function') callee = `module.exports[${JSON.stringify(name)}]`;
      else if (kind === 'undefined') {
        throw new MissingFunction(`Function \`${name}\` not found. Declare it at the top level of your file and spell it exactly \`${name}\`.`);
      } else {
        throw new MissingFunction(`\`${name}\` exists but is not a function (it is a ${kind}).`);
      }
    }
    ctx.__ascend_args__ = JSON.stringify(test.args || []);
    value = vm.runInContext(`${callee}(...JSON.parse(__ascend_args__))`, ctx, { timeout: timeoutMs, filename: '<test>' });
  } else {
    if (test.setup) vm.runInContext(String(test.setup), ctx, { timeout: timeoutMs, filename: '<test setup>' });
    value = vm.runInContext(String(test.expr), ctx, { timeout: timeoutMs, filename: '<test>' });
  }
  if (isThenable(value)) value = await withDeadline(value, deadline - performance.now());
  return value;
}

// --------------------------------------------------------------------------- tests

async function runSingleTest(test, script, solutionPath, sourceLines, outputLimit) {
  const kind = test.kind;
  const writer = new CappedWriter(outputLimit);
  const timers = new TimerTracker();
  const result = { id: test.id, status: 'failed', call: describeCall(test) };
  const mode = test.compare || (kind === 'stdout' ? 'text' : 'exact');
  const tolerance = Number(test.tolerance ?? 1e-6);
  const limitMs = Number(test.timeoutMs) || Math.max(DEFAULT_TEST_TIMEOUT_MS, Number(test.maxMs || 0) * 3);
  const started = performance.now();
  const deadline = started + limitMs;
  asyncFailures.length = 0;
  try {
    const ctx = createContext(solutionPath, writer, test.stdin || '', timers);
    try {
      script.runInContext(ctx, { timeout: limitMs });
    } catch (err) {
      if (!(err instanceof ExitSignal) || err.code !== 0 || kind !== 'stdout') throw err;
    }
    if (kind === 'stdout') {
      const settled = await drain(timers, deadline);
      if (!settled) throw new AsyncTimeout();
      if (asyncFailures.length) throw asyncFailures[0];
      const actualText = writer.value();
      const expectedText = String(test.expected ?? '');
      result.actual = actualText;
      result.expected = expectedText;
      const ok = normalizeText(actualText) === normalizeText(expectedText);
      result.status = ok ? 'passed' : 'failed';
      if (!ok) result.message = 'Printed output differs from the expected output.';
    } else if (kind === 'call' || kind === 'expr') {
      const value = await evaluateTarget(ctx, test, limitMs, deadline);
      if (asyncFailures.length) throw asyncFailures[0];
      result.actual = shortRepr(value);
      result.expected = shortRepr(test.expected);
      const ok = valuesMatch(value, test.expected, mode, tolerance);
      result.status = ok ? 'passed' : 'failed';
      if (!ok) result.message = value === undefined ? 'Returned undefined — did you forget a `return`?' : 'Returned value differs from the expected value.';
    } else if (kind === 'raises') {
      const expected = String(test.exception || 'Error');
      result.expected = `throws ${expected}`;
      let value;
      let thrown;
      let didThrow = false;
      try {
        value = await evaluateTarget(ctx, test, limitMs, deadline);
      } catch (err) {
        if (err instanceof MissingFunction || isTimeoutError(err) || err instanceof AsyncTimeout || err instanceof OutputLimitExceeded) throw err;
        didThrow = true;
        thrown = err;
      }
      if (didThrow) {
        result.actual = `threw ${errorName(thrown)}: ${shortRepr(errorMessage(thrown), 200)}`;
        if (exceptionMatches(thrown, expected)) result.status = 'passed';
        else result.message = `Expected ${expected}, but ${errorName(thrown)} was thrown.`;
      } else {
        result.actual = `returned ${shortRepr(value, 200)}`;
        result.message = `Expected ${expected} to be thrown, but nothing was thrown.`;
      }
    } else {
      result.status = 'error';
      result.message = `Unknown test kind ${JSON.stringify(kind)}.`;
    }
  } catch (err) {
    if (isTimeoutError(err) || err instanceof AsyncTimeout) {
      timers.clearAll();
      return {
        id: test.id,
        status: 'timeout',
        call: describeCall(test),
        durationMs: limitMs,
        message: `Stopped after ${(limitMs / 1000).toFixed(1)} s — possible endless loop or very slow algorithm.`,
      };
    }
    if (err instanceof MissingFunction) {
      result.status = 'failed';
      result.message = err.message;
    } else if (err instanceof OutputLimitExceeded) {
      result.status = 'error';
      result.message = err.message;
    } else if (err instanceof ExitSignal) {
      result.status = 'error';
      result.message = `The program called process.exit(${err.code}) during the test.`;
    } else {
      result.status = 'error';
      result.error = describeError(err, solutionPath, sourceLines);
      result.message = `${result.error.type}: ${result.error.message}`;
    }
  }
  timers.clearAll();
  if (writer.exceeded && result.status !== 'timeout') {
    result.status = 'error';
    result.message = new OutputLimitExceeded(writer.hardLimit).message;
    delete result.error;
  }
  const durationMs = performance.now() - started;
  result.durationMs = Math.round(durationMs * 100) / 100;
  if (test.maxMs != null && result.status === 'passed' && durationMs > Number(test.maxMs)) {
    result.status = 'failed';
    result.slow = true;
    result.message = `Correct, but too slow: ${durationMs.toFixed(0)} ms (limit ${Number(test.maxMs).toFixed(0)} ms).`;
  }
  const printed = writer.value();
  if (kind !== 'stdout' && printed) result.stdout = printed;
  if (writer.truncated) result.outputTruncated = true;
  return result;
}

// --------------------------------------------------------------------------- modes

function sleepSync(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

/**
 * Atomic write (temp file + rename). On Windows a virus scanner or a sync client (OneDrive) can hold a
 * freshly written file for a moment, and the rename then fails with EPERM/EBUSY/EACCES — retry briefly,
 * and as a last resort write the result file directly instead of failing the whole run.
 */
function writeResult(outPath, result) {
  const tmp = `${outPath}.tmp`;
  const json = JSON.stringify(result);
  fs.writeFileSync(tmp, json, 'utf8');
  for (let attempt = 0; attempt < 8; attempt++) {
    try {
      fs.renameSync(tmp, outPath);
      return;
    } catch (err) {
      if (!err || !['EPERM', 'EBUSY', 'EACCES'].includes(err.code)) throw err;
      sleepSync(15 * (attempt + 1));
    }
  }
  fs.writeFileSync(outPath, json, 'utf8');
  try {
    fs.unlinkSync(tmp);
  } catch {
    // the temp file is in the private run folder, which the host removes anyway
  }
}

function compile(source, solutionPath) {
  try {
    return { script: new vm.Script(source, { filename: solutionPath }) };
  } catch (err) {
    const stack = String((err && err.stack) || '');
    const first = stack.split('\n')[0] || '';
    const m = /:(\d+)$/.exec(first);
    const line = m ? Number(m[1]) : null;
    return {
      syntax: {
        type: errorName(err),
        message: errorMessage(err),
        line,
        column: null,
        text: line ? source.split(/\r?\n/)[line - 1] || '' : '',
      },
    };
  }
}

async function runTestsMode(spec, result, outPath) {
  const solutionPath = spec.solution;
  const outputLimit = Number((spec.limits && spec.limits.outputChars) || 20000);
  const source = fs.readFileSync(solutionPath, 'utf8');
  const compiled = compile(source, solutionPath);
  if (compiled.syntax) {
    result.status = 'syntax-error';
    result.syntax = compiled.syntax;
    return;
  }
  const sourceLines = source.split(/\r?\n/);
  writeResult(outPath, result);
  for (const test of spec.tests || []) {
    result.currentTest = test.id;
    writeResult(outPath, result);
    result.tests.push(await runSingleTest(test, compiled.script, solutionPath, sourceLines, outputLimit));
    result.currentTest = null;
    writeResult(outPath, result);
  }
}

async function runProgramMode(spec, result) {
  const solutionPath = spec.solution;
  const limits = spec.limits || {};
  const outputLimit = Number(limits.outputChars || 20000);
  const source = fs.readFileSync(solutionPath, 'utf8');
  const compiled = compile(source, solutionPath);
  if (compiled.syntax) {
    result.status = 'syntax-error';
    result.syntax = compiled.syntax;
    return;
  }
  const sourceLines = source.split(/\r?\n/);
  const writer = new CappedWriter(outputLimit);
  const timers = new TimerTracker();
  const seconds = Math.max(1, Number(limits.wallSeconds || 8) - 1);
  const run = { error: null };
  const started = performance.now();
  const deadline = started + seconds * 1000;
  asyncFailures.length = 0;
  const timeoutError = () => ({
    type: 'Timeout',
    message: `Stopped after ${seconds.toFixed(0)} s — possible endless loop.`,
    line: null,
    traceback: `Stopped after ${seconds.toFixed(0)} s — possible endless loop.`,
  });
  try {
    const ctx = createContext(solutionPath, writer, spec.stdin || '', timers);
    try {
      compiled.script.runInContext(ctx, { timeout: seconds * 1000 });
    } catch (err) {
      if (!(err instanceof ExitSignal)) throw err;
      if (err.code !== 0) run.exitCode = err.code;
    }
    const settled = await drain(timers, deadline);
    if (!settled) {
      run.timedOut = true;
      run.error = timeoutError();
    } else if (asyncFailures.length) {
      run.error = describeError(asyncFailures[0], solutionPath, sourceLines);
    }
  } catch (err) {
    if (isTimeoutError(err)) {
      run.timedOut = true;
      run.error = timeoutError();
    } else if (err instanceof OutputLimitExceeded) {
      run.error = { type: 'OutputLimitExceeded', message: err.message, line: null, traceback: err.message };
    } else {
      run.error = describeError(err, solutionPath, sourceLines);
    }
  }
  timers.clearAll();
  if (writer.exceeded && !run.error) {
    const message = new OutputLimitExceeded(writer.hardLimit).message;
    run.error = { type: 'OutputLimitExceeded', message, line: null, traceback: message };
  }
  run.durationMs = Math.round((performance.now() - started) * 100) / 100;
  run.stdout = writer.value();
  run.outputTruncated = writer.truncated;
  result.run = run;
}

// --------------------------------------------------------------------------- mutation testing
//
// Test-writing missions: the learner's file registers tests with `test('name', () => { ... })` and
// checks results with `assert` (node:assert/strict). The code under test (the correct "reference"
// or one deliberately broken mutant) runs first in a fresh context, so its top-level functions are
// globals for the learner's file. A good suite passes on the reference and fails on every mutant.

const strictAssert = require('node:assert/strict');

async function runLearnerTest(entry, ctx, testsPath, sourceLines) {
  const started = performance.now();
  const limitMs = DEFAULT_TEST_TIMEOUT_MS;
  const deadline = started + limitMs;
  asyncFailures.length = 0;
  let outcome = { name: entry.name, status: 'passed' };
  try {
    ctx.__ascend_test_fn__ = entry.fn;
    const value = vm.runInContext('__ascend_test_fn__()', ctx, { timeout: limitMs, filename: '<test runner>' });
    if (isThenable(value)) await withDeadline(value, deadline - performance.now());
    if (asyncFailures.length) throw asyncFailures[0];
  } catch (err) {
    if (isTimeoutError(err) || err instanceof AsyncTimeout) {
      outcome = { name: entry.name, status: 'timeout', message: `"${entry.name}" did not finish within ${(limitMs / 1000).toFixed(1)} s.` };
    } else if (err instanceof OutputLimitExceeded) {
      outcome = { name: entry.name, status: 'error', message: err.message };
    } else {
      outcome = { name: entry.name, status: errorName(err) === 'AssertionError' ? 'failed' : 'error', error: describeError(err, testsPath, sourceLines) };
    }
  }
  outcome.durationMs = Math.round((performance.now() - started) * 100) / 100;
  return outcome;
}

function failureText(outcome) {
  if (outcome.error) {
    const first = String(outcome.error.message || '').split('\n')[0];
    return `${outcome.error.type}${first ? `: ${first}` : ''}`;
  }
  return String(outcome.message || outcome.status);
}

async function runSubject(subject, testsScript, testsPath, sourceLines, outputLimit) {
  const started = performance.now();
  const entry = { id: subject.id, status: 'failed' };
  const reference = subject.id === 'reference';
  const writer = new CappedWriter(outputLimit);
  const timers = new TimerTracker();
  const registered = [];
  let ctx;
  try {
    ctx = createContext(testsPath, writer, '', timers);
    ctx.assert = strictAssert;
    ctx.test = (name, fn) => {
      if (typeof name !== 'string' || typeof fn !== 'function') throw new TypeError('test(name, fn) needs a name and a function');
      registered.push({ name, fn });
    };
    const subjectSource = fs.readFileSync(subject.path, 'utf8');
    new vm.Script(subjectSource, { filename: subject.path }).runInContext(ctx, { timeout: DEFAULT_TEST_TIMEOUT_MS });
    testsScript.runInContext(ctx, { timeout: DEFAULT_TEST_TIMEOUT_MS });
  } catch (err) {
    timers.clearAll();
    entry.status = 'error';
    entry.error = describeError(err, testsPath, sourceLines);
    entry.message = `Your test file crashed while loading: ${entry.error.type}: ${entry.error.message}`;
    entry.durationMs = Math.round((performance.now() - started) * 100) / 100;
    return { entry, names: [] };
  }
  const outcomes = [];
  for (const test of registered) outcomes.push(await runLearnerTest(test, ctx, testsPath, sourceLines));
  timers.clearAll();
  const failing = outcomes.filter((o) => o.status !== 'passed');
  if (reference) {
    if (registered.length === 0) {
      entry.message = "No tests found. Register them with test('name', () => { ... }).";
    } else if (failing.length) {
      const first = failing[0];
      entry.message = `"${first.name}" fails on the CORRECT implementation, so the test itself is wrong — ${failureText(first)}`;
      if (first.error) entry.error = first.error;
    } else {
      entry.status = 'passed';
      entry.message = `All ${registered.length} test(s) pass on the correct implementation.`;
    }
  } else if (failing.length) {
    entry.status = 'passed';
    entry.message = `Caught by "${failing[0].name}".`;
  } else {
    entry.message = 'Survived — every test still passes on this broken version.';
  }
  entry.durationMs = Math.round((performance.now() - started) * 100) / 100;
  return { entry, names: registered.map((t) => t.name) };
}

async function runMutationMode(spec, result, outPath) {
  const testsPath = spec.solution;
  const outputLimit = Number((spec.limits && spec.limits.outputChars) || 20000);
  const source = fs.readFileSync(testsPath, 'utf8');
  const compiled = compile(source, testsPath);
  if (compiled.syntax) {
    result.status = 'syntax-error';
    result.syntax = compiled.syntax;
    return;
  }
  const sourceLines = source.split(/\r?\n/);
  writeResult(outPath, result);
  for (const subject of spec.subjects || []) {
    result.currentTest = subject.id;
    writeResult(outPath, result);
    const { entry, names } = await runSubject(subject, compiled.script, testsPath, sourceLines, outputLimit);
    if (subject.id === 'reference') result.testFunctions = names;
    result.tests.push(entry);
    result.currentTest = null;
    writeResult(outPath, result);
  }
}

function parseArgs(argv) {
  let specPath;
  let outPath;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--spec' && i + 1 < argv.length) specPath = argv[++i];
    else if (argv[i] === '--out' && i + 1 < argv.length) outPath = argv[++i];
  }
  if (!specPath || !outPath) {
    process.stderr.write('usage: ascend_harness.cjs --spec SPEC.json --out RESULT.json\n');
    process.exit(2);
  }
  return { specPath, outPath };
}

async function main(argv) {
  const { specPath, outPath } = parseArgs(argv);
  const result = {
    version: HARNESS_VERSION,
    node: process.versions.node,
    status: 'ok',
    complete: false,
    tests: [],
    quality: [],
    bonus: [],
    currentTest: null,
  };
  try {
    const spec = JSON.parse(fs.readFileSync(specPath, 'utf8'));
    if (spec.mode === 'run') await runProgramMode(spec, result);
    else if (spec.mode === 'mutation') await runMutationMode(spec, result, outPath);
    else await runTestsMode(spec, result, outPath);
  } catch (err) {
    result.status = 'harness-error';
    result.harnessError = String((err && err.stack) || err).slice(0, 4000);
  }
  result.complete = true;
  result.currentTest = null;
  writeResult(outPath, result);
  // Learner timers or open handles must not keep the harness alive.
  process.exit(0);
}

main(process.argv.slice(2));

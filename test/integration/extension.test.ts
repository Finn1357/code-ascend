/**
 * Integration tests — run inside a real VS Code instance via @vscode/test-cli.
 * They use the real content packs, the real harnesses and real runtimes
 * (Python from the machine; Node from the PATH or VS Code's built-in runtime).
 */
import * as assert from 'node:assert';
import { promises as fsp } from 'node:fs';
import * as vscode from 'vscode';
import { detectNode, embeddedNodeCandidate } from '../../src/core/execution/nodeRuntime';
import { LocalProcessRunner } from '../../src/core/execution/processRunner';
import type { CodeAscendApi } from '../../src/extension/extension';

const EXTENSION_ID = 'code-ascend.code-ascend';
const CHALLENGE = 'python-core:type-mismatch';
const JS_CHALLENGE = 'javascript-core:const-crash';

const SOLUTION = `def status_line(callsign, level):
    return "Operator " + callsign + " // level " + str(level)


def next_level_line(callsign, level):
    return "Operator " + callsign + " // next level " + str(level + 1)
`;

const JS_SOLUTION = `function countActive(signals) {
  let count = 0;
  for (const signal of signals) {
    if (signal.status === 'active') {
      count += 1;
    }
  }
  return count;
}
`;

const TS_CHALLENGE = 'typescript-core:type-leak';

const TS_SOLUTION = `function parseCharge(raw: string): number {
  return Number(raw.trim());
}

function totalCharge(raws: string[]): number {
  let total = 0;
  for (const raw of raws) {
    total += parseCharge(raw);
  }
  return total;
}
`;

const totalXp =(api: CodeAscendApi) => api.controller.snapshot.ledger.reduce((n, e) => n + e.amount, 0);

/** Replaces the content of the mission file (open document if any) and saves it. */
async function replaceMissionText(api: CodeAscendApi, challengeId: string, text: string): Promise<string> {
  const challenge = (api.controller as unknown as { registry: { challenge(id: string): unknown } }).registry.challenge(challengeId);
  const file = api.controller.workspace.fileFor(challenge as Parameters<CodeAscendApi['controller']['workspace']['fileFor']>[0]);
  const doc = await vscode.workspace.openTextDocument(vscode.Uri.file(file));
  const edit = new vscode.WorkspaceEdit();
  edit.replace(doc.uri, new vscode.Range(0, 0, doc.lineCount, 0), text);
  assert.ok(await vscode.workspace.applyEdit(edit), 'edit applied');
  assert.ok(await doc.save(), 'document saved');
  assert.strictEqual(await fsp.readFile(file, 'utf8'), text, 'solution is on disk');
  return file;
}

describe('CODE//ASCEND extension', function () {
  this.timeout(120000);
  let api: CodeAscendApi;

  before(async () => {
    const ext = vscode.extensions.getExtension<CodeAscendApi>(EXTENSION_ID);
    assert.ok(ext, 'extension is installed');
    api = await ext.activate();
  });

  it('registers its commands', async () => {
    const commands = await vscode.commands.getCommands(true);
    for (const id of ['codeAscend.openCommandCenter', 'codeAscend.runTests', 'codeAscend.openSkillTree', 'codeAscend.exportProgress', 'codeAscend.deleteAllData']) {
      assert.ok(commands.includes(id), `${id} registered`);
    }
  });

  it('opens the Command Center panel', async () => {
    await vscode.commands.executeCommand('codeAscend.openCommandCenter');
    assert.strictEqual(api.controller.panel.isOpen, true);
  });

  it('materialises a mission file and opens it in the editor', async () => {
    await api.controller.openChallenge(CHALLENGE);
    const editor = vscode.window.activeTextEditor;
    assert.ok(editor, 'an editor is active');
    assert.match(editor.document.uri.fsPath, /type_mismatch\.py$/);
    assert.match(editor.document.getText(), /MISSION: TYPE MISMATCH/);
    assert.strictEqual(api.controller.workspace.activeChallengeId(), CHALLENGE);
  });

  it('runs the real tests: starter fails, fixed code passes and earns XP exactly once', async () => {
    await api.controller.runtime.detect('python', true);
    if (api.controller.runtime.status('python').status !== 'ready') {
      console.warn('Python not available — skipping execution part of the integration test');
      return;
    }
    await api.controller.runTests(CHALLENGE);
    let progress = api.controller.snapshot.challenges[CHALLENGE];
    assert.strictEqual(progress?.runs, 1);
    assert.strictEqual(progress?.solvedAt, undefined, 'starter must not pass');

    await replaceMissionText(api, CHALLENGE, SOLUTION);
    await api.controller.runTests(CHALLENGE);
    progress = api.controller.snapshot.challenges[CHALLENGE];
    assert.ok(progress?.solvedAt, 'fixed code passes');
    assert.strictEqual(progress?.solo, true);
    const xp = totalXp(api);
    assert.ok(xp >= 40, `XP awarded (${xp})`);

    await api.controller.runTests(CHALLENGE);
    assert.strictEqual(totalXp(api), xp, 're-running does not farm XP');

    const saved = JSON.parse(await fsp.readFile(vscode.Uri.joinPath(vscode.Uri.file(api.controller.workspace.root), '..', 'save.json').fsPath, 'utf8'));
    assert.ok(saved.challenges[CHALLENGE].solvedAt, 'progress is persisted to disk');
  });

  it('runs a JavaScript mission with a real Node runtime (PATH or VS Code built-in)', async () => {
    await api.controller.runtime.detect('javascript', true);
    const status = api.controller.runtime.status('javascript');
    assert.strictEqual(status.status, 'ready', `Node runtime available (${status.message ?? ''})`);

    await api.controller.openChallenge(JS_CHALLENGE);
    const editor = vscode.window.activeTextEditor;
    assert.ok(editor, 'an editor is active');
    assert.match(editor.document.uri.fsPath, /const-crash\.js$/);
    assert.strictEqual(api.controller.workspace.activeChallengeId(), JS_CHALLENGE);

    const before = totalXp(api);
    await api.controller.runTests(JS_CHALLENGE);
    assert.strictEqual(api.controller.snapshot.challenges[JS_CHALLENGE]?.solvedAt, undefined, 'starter must not pass');

    await replaceMissionText(api, JS_CHALLENGE, JS_SOLUTION);
    await api.controller.runTests(JS_CHALLENGE);
    const last = (api.controller as unknown as { lastResults: Map<string, unknown> }).lastResults.get(JS_CHALLENGE);
    assert.ok(api.controller.snapshot.challenges[JS_CHALLENGE]?.solvedAt, `fixed JavaScript passes — last result: ${JSON.stringify(last)}`);
    assert.ok(totalXp(api) > before, 'XP awarded for the JavaScript mission');
  });

  it('runs a TypeScript mission: type errors block solving, the fixed code solves it', async () => {
    await api.controller.openChallenge(TS_CHALLENGE);
    const editor = vscode.window.activeTextEditor;
    assert.ok(editor, 'an editor is active');
    assert.match(editor.document.uri.fsPath, /type-leak\.ts$/);
    const folder = vscode.Uri.joinPath(editor.document.uri, '..');
    await vscode.workspace.fs.stat(vscode.Uri.joinPath(folder, 'tsconfig.json'));
    await vscode.workspace.fs.stat(vscode.Uri.joinPath(folder, 'ascend-env.d.ts'));

    await api.controller.runTests(TS_CHALLENGE);
    const lastResults = (api.controller as unknown as { lastResults: Map<string, { quality: { rule: string; passed: boolean }[] }> }).lastResults;
    const starter = lastResults.get(TS_CHALLENGE);
    assert.strictEqual(api.controller.snapshot.challenges[TS_CHALLENGE]?.solvedAt, undefined, 'starter must not pass');
    assert.deepStrictEqual(starter?.quality.find((q) => q.rule === 'typecheck')?.passed, false, `typecheck fails for the starter: ${JSON.stringify(starter)}`);

    await replaceMissionText(api, TS_CHALLENGE, TS_SOLUTION);
    await api.controller.runTests(TS_CHALLENGE);
    assert.ok(api.controller.snapshot.challenges[TS_CHALLENGE]?.solvedAt, `fixed TypeScript passes — last result: ${JSON.stringify(lastResults.get(TS_CHALLENGE))}`);
  });

  it('runs a test-writing mission with real mutants, then replays it as a Speed Run', async () => {
    const id = 'javascript-core:frequency-tests';
    const registry = (api.controller as unknown as { registry: { challenge(id: string): { starterCode: string; solutionCode: string } | undefined } }).registry;
    const mission = registry.challenge(id);
    assert.ok(mission, 'test-writing mission is installed');
    await api.controller.openChallenge(id);
    const editor = vscode.window.activeTextEditor;
    assert.ok(editor, 'an editor is active');
    assert.match(editor.document.uri.fsPath, /frequency-tests\.js$/);
    const subject = vscode.Uri.joinPath(editor.document.uri, '..', 'radio.js');
    assert.match(Buffer.from(await vscode.workspace.fs.readFile(subject)).toString('utf8'), /function isValidFrequency/, 'code under test sits next to the tests');

    await api.controller.runTests(id);
    const lastResults = (api.controller as unknown as { lastResults: Map<string, { tests: { id: string; status: string }[] }> }).lastResults;
    const starter = lastResults.get(id);
    assert.strictEqual(api.controller.snapshot.challenges[id]?.solvedAt, undefined, 'one starter test does not catch the mutants');
    assert.strictEqual(starter?.tests.find((t) => t.id === 'reference')?.status, 'passed', `starter test passes on the reference: ${JSON.stringify(starter)}`);

    await replaceMissionText(api, id, mission.solutionCode);
    await api.controller.runTests(id);
    assert.ok(api.controller.snapshot.challenges[id]?.solvedAt, `the full suite catches every mutant — ${JSON.stringify(lastResults.get(id))}`);

    // Speed Run: the file goes back to the starter, the clock runs until all checks pass again.
    await api.controller.startTrial('speedrun', id, { confirm: false });
    assert.strictEqual(api.controller.snapshot.activeTrial?.mode, 'speedrun');
    const file = api.controller.workspace.fileFor(mission as Parameters<CodeAscendApi['controller']['workspace']['fileFor']>[0]);
    assert.strictEqual(await fsp.readFile(file, 'utf8'), mission.starterCode, 'trial starts from the starter code');
    await replaceMissionText(api, id, mission.solutionCode);
    await api.controller.runTests(id);
    assert.strictEqual(api.controller.snapshot.activeTrial, undefined, 'trial finished');
    assert.ok((api.controller.snapshot.trials[id]?.speedrun?.bestMs ?? -1) >= 0, 'a best time was recorded');
    // Weekly Ops start once a profile exists and are settled by the host after every saved action.
    assert.strictEqual(api.controller.snapshot.weekly, undefined, 'no Weekly Ops before onboarding');
    const dispatch = (api.controller as unknown as { dispatch(msg: unknown, from: unknown): Promise<void> }).dispatch.bind(api.controller);
    await dispatch(
      {
        type: 'onboarding.complete',
        input: {
          callsign: 'Tester',
          experience: 'beginner',
          primaryLanguage: 'javascript',
          goals: [],
          intensity: 'focused',
          interests: [],
          uiLanguage: 'en',
          storyMode: false,
          nexusPersonality: 'minimal',
          skipModules: [],
        },
      },
      api.controller.panel,
    );
    const after = api.controller.snapshot as { weekly?: { week: string } };
    assert.match(after.weekly?.week ?? '', /^\d{4}-W\d{2}$/, 'this week has a persisted Weekly Ops pick');
  });

  it('runs a multi-file Broken System mission: every file is created, fixed and saved', async () => {
    const id = 'javascript-core:cargo-router';
    type Mission = { solutionCode: string; extraFiles: { name: string; solutionCode: string; starterCode: string }[] };
    const registry = (api.controller as unknown as { registry: { challenge(id: string): Mission | undefined } }).registry;
    const mission = registry.challenge(id);
    assert.ok(mission && mission.extraFiles.length === 2, 'broken-system mission with two extra files');
    await api.controller.openChallenge(id);
    const workspace = api.controller.workspace as unknown as { filesFor(c: unknown): string[] };
    const files = workspace.filesFor(mission);
    assert.deepStrictEqual(files.map((f) => f.split(/[\\/]/).pop()), ['cargo-router.js', 'manifest.js', 'pricing.js']);
    for (const [i, extra] of mission.extraFiles.entries()) {
      assert.strictEqual(await fsp.readFile(files[i + 1]!, 'utf8'), extra.starterCode, `${extra.name} starts as the broken version`);
    }

    await api.controller.runTests(id);
    assert.strictEqual(api.controller.snapshot.challenges[id]?.solvedAt, undefined, 'the broken system does not pass');

    // Repair every file through the editor (unsaved edits must be saved by the run itself).
    await replaceMissionText(api, id, mission.solutionCode);
    for (const [i, extra] of mission.extraFiles.entries()) {
      const doc = await vscode.workspace.openTextDocument(vscode.Uri.file(files[i + 1]!));
      const edit = new vscode.WorkspaceEdit();
      edit.replace(doc.uri, new vscode.Range(0, 0, doc.lineCount, 0), extra.solutionCode);
      assert.ok(await vscode.workspace.applyEdit(edit), `edit ${extra.name}`);
      assert.ok(doc.isDirty, `${extra.name} is left unsaved on purpose`);
    }
    await api.controller.runTests(id);
    const last = (api.controller as unknown as { lastResults: Map<string, unknown> }).lastResults.get(id);
    assert.ok(api.controller.snapshot.challenges[id]?.solvedAt, `the repaired system passes — ${JSON.stringify(last)}`);
  });

  it('runs the TypeScript capstone: ES modules with .ts imports, type-checked across files, unsaved edits included', async () => {
    const id = 'typescript-core:dispatch-board';
    type Mission = { solutionCode: string; extraFiles: { name: string; solutionCode: string; starterCode: string }[] };
    const registry = (api.controller as unknown as { registry: { challenge(id: string): Mission | undefined } }).registry;
    const mission = registry.challenge(id);
    assert.ok(mission && mission.extraFiles.length === 2, 'capstone with two extra files');
    await api.controller.openChallenge(id);
    const workspace = api.controller.workspace as unknown as { filesFor(c: unknown): string[] };
    const files = workspace.filesFor(mission);
    assert.deepStrictEqual(files.map((f) => f.split(/[\\/]/).pop()), ['dispatch-board.ts', 'types.ts', 'validate.ts']);
    // the editor checks with the same rules as the grader
    const tsconfig = JSON.parse(await fsp.readFile(files[0]!.replace(/dispatch-board\.ts$/, 'tsconfig.json'), 'utf8')) as { compilerOptions: Record<string, unknown> };
    assert.strictEqual(tsconfig.compilerOptions.verbatimModuleSyntax, true);
    assert.strictEqual(tsconfig.compilerOptions.allowImportingTsExtensions, true);

    await api.controller.runTests(id);
    assert.strictEqual(api.controller.snapshot.challenges[id]?.solvedAt, undefined, 'the starter does not pass');

    await replaceMissionText(api, id, mission.solutionCode);
    for (const [i, extra] of mission.extraFiles.entries()) {
      const doc = await vscode.workspace.openTextDocument(vscode.Uri.file(files[i + 1]!));
      const edit = new vscode.WorkspaceEdit();
      edit.replace(doc.uri, new vscode.Range(0, 0, doc.lineCount, 0), extra.solutionCode);
      assert.ok(await vscode.workspace.applyEdit(edit), `edit ${extra.name}`);
      assert.ok(doc.isDirty, `${extra.name} is left unsaved on purpose`);
    }
    await api.controller.runTests(id);
    const last = (api.controller as unknown as { lastResults: Map<string, unknown> }).lastResults.get(id);
    assert.ok(api.controller.snapshot.challenges[id]?.solvedAt, `the finished board passes tests and the cross-file type check — ${JSON.stringify(last)}`);
  });

  it('runs an edited lesson block for real — and compares only the original with its expected output', async () => {
    type Message = { type: string; output?: { target: string; stdout: string; edited?: boolean; matchesExpected?: boolean } };
    type Block = { id: string; type: string; runnable?: boolean };
    const ctl = api.controller as unknown as {
      registry: { lesson(id: string): { blocks: Block[] } | undefined };
      dispatch(msg: unknown, from: { post(m: Message): void }): Promise<void>;
      broadcast(m: Message): void;
    };
    const lessonId = 'python-core:format-spec';
    const block = ctl.registry.lesson(lessonId)!.blocks.find((b) => b.type === 'code' && b.runnable)!;
    const captured: Message[] = [];
    const original = ctl.broadcast.bind(ctl);
    ctl.broadcast = (m) => {
      captured.push(m);
      original(m);
    };
    try {
      const from = { post: (m: Message) => captured.push(m) };
      await ctl.dispatch({ type: 'code.run', target: { kind: 'lesson', lessonId, blockId: block.id, code: 'print(f"CH-{7:03d}")' } }, from);
      const edited = captured.filter((m) => m.type === 'run.output').at(-1)?.output;
      assert.strictEqual(edited?.stdout.trim(), 'CH-007', 'the edited code ran');
      assert.strictEqual(edited?.edited, true);
      assert.strictEqual(edited?.matchesExpected, undefined, 'an experiment is not compared with the expected output');

      await ctl.dispatch({ type: 'code.run', target: { kind: 'lesson', lessonId, blockId: block.id } }, from);
      const unchanged = captured.filter((m) => m.type === 'run.output').at(-1)?.output;
      assert.strictEqual(unchanged?.edited, undefined);
      assert.strictEqual(unchanged?.matchesExpected, true, 'the original block matches its verified output');
    } finally {
      ctl.broadcast = original;
    }
  });

  it('can still find the embedded VS Code Node runtime without a PATH entry', async () => {
    const embedded = embeddedNodeCandidate(process.execPath);
    const result = await detectNode(new LocalProcessRunner(), undefined, embedded);
    assert.ok(result.ok, 'some Node runtime is detected');
    // Probe the embedded candidate on its own to prove ELECTRON_RUN_AS_NODE works in this VS Code build.
    const runner = new LocalProcessRunner();
    const probe = await runner.run({
      command: embedded.command,
      args: ['-e', 'console.log(process.versions.node)'],
      cwd: api.controller.workspace.root,
      timeoutMs: 15000,
      maxOutputBytes: 4096,
      env: { ...embedded.env, PATH: process.env.PATH ?? '' },
    });
    assert.strictEqual(probe.exitCode, 0, `embedded runtime starts (${probe.stderr})`);
    assert.match(probe.stdout.trim(), /^\d+\.\d+\.\d+$/);
  });
});

/**
 * Loads and validates a content pack through an FsLike abstraction.
 * Never throws for content problems: issues are collected so one broken item
 * cannot take the whole course down.
 */
import type { z } from 'zod';
import { tierIssues } from '../challenges/tiers';
import { LANGUAGE_INFO, languageForFence, type LanguageId } from './languages';
import { parseLesson } from './lessonParser';
import {
  ChallengeFileSchema,
  LessonFrontmatterSchema,
  ModuleSchema,
  PackManifestSchema,
  QUALITY_RULES_BY_LANGUAGE,
  SkillTreeSchema,
  isCodeChallenge,
  isReviewChallenge,
  qualify,
  type Challenge,
  type Lesson,
  type ResolvedModule,
  type ResolvedPack,
  type Trust,
} from './schema';

/** Minimal read-only file access relative to the pack root (always '/'-separated). */
export interface FsLike {
  readText(relativePath: string): Promise<string>;
  exists(relativePath: string): Promise<boolean>;
}

export interface ContentIssue {
  packId: string;
  path: string;
  message: string;
}

export interface LoadResult {
  pack: ResolvedPack | null;
  issues: ContentIssue[];
}

function formatZodError(error: z.ZodError): string {
  return error.issues.map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`).join('; ');
}

async function readJson(fs: FsLike, path: string): Promise<unknown> {
  return JSON.parse(await fs.readText(path));
}

export async function loadPack(fs: FsLike, trust: Trust, fallbackId = 'unknown-pack'): Promise<LoadResult> {
  const issues: ContentIssue[] = [];
  let packId = fallbackId;
  const issue = (path: string, message: string) => issues.push({ packId, path, message });

  let manifestRaw: unknown;
  try {
    manifestRaw = await readJson(fs, 'pack.json');
  } catch (err) {
    issue('pack.json', `cannot read manifest: ${(err as Error).message}`);
    return { pack: null, issues };
  }
  const manifestParsed = PackManifestSchema.safeParse(manifestRaw);
  if (!manifestParsed.success) {
    issue('pack.json', formatZodError(manifestParsed.error));
    return { pack: null, issues };
  }
  const manifest = manifestParsed.data;
  packId = manifest.id;

  let skillTree;
  try {
    const parsed = SkillTreeSchema.safeParse(await readJson(fs, manifest.skillTree));
    if (!parsed.success) {
      issue(manifest.skillTree, formatZodError(parsed.error));
      return { pack: null, issues };
    }
    skillTree = parsed.data;
  } catch (err) {
    issue(manifest.skillTree, `cannot read skill tree: ${(err as Error).message}`);
    return { pack: null, issues };
  }

  const modules: ResolvedModule[] = [];
  const lessons: Lesson[] = [];
  const challenges: Challenge[] = [];
  const seen = new Set<string>();

  for (const moduleDir of manifest.modules) {
    const base = `modules/${moduleDir}`;
    let moduleDef;
    try {
      const parsed = ModuleSchema.safeParse(await readJson(fs, `${base}/module.json`));
      if (!parsed.success) {
        issue(`${base}/module.json`, formatZodError(parsed.error));
        continue;
      }
      moduleDef = parsed.data;
    } catch (err) {
      issue(`${base}/module.json`, `cannot read module: ${(err as Error).message}`);
      continue;
    }
    const resolvedItems: string[] = [];
    for (const ref of moduleDef.items) {
      const [kind, localId] = ref.split(':') as ['lesson' | 'challenge', string];
      const id = qualify(packId, localId);
      if (seen.has(id)) {
        issue(base, `duplicate item id "${localId}"`);
        continue;
      }
      if (kind === 'lesson') {
        const path = `${base}/lessons/${localId}.md`;
        const lesson = await loadLesson(fs, path, packId, manifest.language, moduleDef.id, localId, issue);
        if (lesson) {
          lessons.push(lesson);
          resolvedItems.push(id);
          seen.add(id);
        }
      } else {
        const dir = `${base}/challenges/${localId}`;
        const challenge = await loadChallenge(fs, dir, packId, manifest.language, moduleDef.id, localId, issue);
        if (challenge) {
          challenges.push(challenge);
          resolvedItems.push(id);
          seen.add(id);
        }
      }
    }
    modules.push({
      id: moduleDef.id,
      packId,
      title: moduleDef.title,
      summary: moduleDef.summary,
      items: resolvedItems,
      placement: moduleDef.placement.map((ref) => qualify(packId, ref.split(':')[1] ?? '')),
      ...(moduleDef.operation ? { operation: moduleDef.operation } : {}),
    });
    if (moduleDef.operation && moduleDef.items.filter((ref) => ref.startsWith('challenge:')).length < 3) {
      issue(`${base}/module.json`, 'an operation chain needs at least three missions');
    }
  }

  const pack: ResolvedPack = { manifest, trust, skillTree, modules, lessons, challenges };
  crossValidate(pack, issue);
  return { pack, issues };
}

async function loadLesson(
  fs: FsLike,
  path: string,
  packId: string,
  language: LanguageId,
  moduleId: string,
  localId: string,
  issue: (path: string, message: string) => void,
): Promise<Lesson | null> {
  try {
    const parsed = parseLesson(await fs.readText(path));
    const front = LessonFrontmatterSchema.safeParse(parsed.frontmatter);
    if (!front.success) {
      issue(path, formatZodError(front.error));
      return null;
    }
    if (front.data.id !== localId) {
      issue(path, `frontmatter id "${front.data.id}" does not match file name "${localId}"`);
      return null;
    }
    for (const block of parsed.blocks) {
      if (block.type === 'check' && block.answer.some((a) => a >= block.options.length)) {
        issue(path, `check "${block.id}" has an answer index out of range`);
        return null;
      }
      if (block.type === 'code' && block.runnable && languageForFence(block.language) !== language) {
        issue(path, `runnable block "${block.id}" is \`${block.language}\`, but this pack runs ${language}`);
        return null;
      }
    }
    return {
      kind: 'lesson',
      id: qualify(packId, localId),
      localId,
      packId,
      moduleId,
      language,
      title: front.data.title,
      skills: front.data.skills,
      minutes: front.data.minutes,
      summary: front.data.summary,
      blocks: parsed.blocks,
    };
  } catch (err) {
    issue(path, (err as Error).message);
    return null;
  }
}

async function loadChallenge(
  fs: FsLike,
  dir: string,
  packId: string,
  language: LanguageId,
  moduleId: string,
  localId: string,
  issue: (path: string, message: string) => void,
): Promise<Challenge | null> {
  const path = `${dir}/challenge.json`;
  let raw: unknown;
  try {
    raw = await readJson(fs, path);
  } catch (err) {
    issue(path, `cannot read challenge: ${(err as Error).message}`);
    return null;
  }
  const parsed = ChallengeFileSchema.safeParse(raw);
  if (!parsed.success) {
    issue(path, formatZodError(parsed.error));
    return null;
  }
  const file = parsed.data;
  if (file.id !== localId) {
    issue(path, `id "${file.id}" does not match folder name "${localId}"`);
    return null;
  }
  const common = { id: qualify(packId, localId), localId, packId, moduleId, language, kind: 'challenge' as const };
  try {
    if (file.type === 'predict-output') {
      const { snippet, ...rest } = file;
      return { ...rest, ...common, snippetCode: await fs.readText(`${dir}/${snippet}`) };
    }
    if (file.type === 'quiz') {
      return { ...file, ...common };
    }
    if (file.type === 'code-review' || file.type === 'debug-detective') {
      const { snippet, fixed, ...rest } = file;
      return {
        ...rest,
        ...common,
        snippetFile: snippet,
        snippetCode: await fs.readText(`${dir}/${snippet}`),
        fixedCode: await fs.readText(`${dir}/${fixed}`),
      };
    }
    const { starter, solution, mutation, files, ...rest } = file;
    return {
      ...rest,
      ...common,
      starterFile: starter,
      starterCode: await fs.readText(`${dir}/${starter}`),
      solutionCode: await fs.readText(`${dir}/${solution}`),
      extraFiles: await Promise.all(
        files.map(async (f) => ({ name: f.name, starterCode: await fs.readText(`${dir}/${f.starter}`), solutionCode: await fs.readText(`${dir}/${f.solution}`) })),
      ),
      ...(mutation
        ? {
            mutation: {
              module: mutation.module,
              subjectFile: mutation.subject,
              subjectCode: await fs.readText(`${dir}/${mutation.subject}`),
              mutants: await Promise.all(
                mutation.mutants.map(async (m) => ({
                  id: m.id,
                  title: m.title,
                  ...(m.hint ? { hint: m.hint } : {}),
                  hidden: m.hidden,
                  code: await fs.readText(`${dir}/${m.file}`),
                })),
              ),
              minTests: mutation.minTests,
            },
          }
        : {}),
    };
  } catch (err) {
    issue(dir, `cannot read challenge files: ${(err as Error).message}`);
    return null;
  }
}

/** Lines of a snippet as the learner sees them (a trailing newline does not add a line). */
export function snippetLines(code: string): string[] {
  return code.replace(/\r\n?/g, '\n').replace(/\n$/, '').split('\n');
}

function crossValidate(pack: ResolvedPack, issue: (path: string, message: string) => void): void {
  const skillIds = new Set(pack.skillTree.nodes.map((n) => n.id));
  for (const node of pack.skillTree.nodes) {
    for (const req of node.requires) {
      if (!skillIds.has(req)) issue(pack.manifest.skillTree, `node "${node.id}" requires unknown node "${req}"`);
    }
  }
  const specIds = new Set<string>();
  for (const spec of pack.skillTree.specializations) {
    if (specIds.has(spec.id)) issue(pack.manifest.skillTree, `duplicate specialization "${spec.id}"`);
    specIds.add(spec.id);
    for (const n of spec.nodes) {
      if (!skillIds.has(n)) issue(pack.manifest.skillTree, `specialization "${spec.id}" names unknown node "${n}"`);
    }
  }
  const items = [...pack.lessons, ...pack.challenges];
  const localIds = new Set(pack.challenges.map((c) => c.localId));
  for (const item of items) {
    const where = `${item.kind}:${item.localId}`;
    const primary = item.skills[0];
    if (primary && !skillIds.has(primary)) issue(where, `primary skill "${primary}" is not in the skill tree`);
    if (item.kind !== 'challenge') continue;
    for (const follow of item.followUp) {
      if (!localIds.has(follow)) issue(where, `followUp "${follow}" does not exist`);
    }
    if (item.type === 'quiz') {
      for (const q of item.questions) {
        if (q.answer.some((a) => a >= q.options.length)) issue(where, `question "${q.id}" answer out of range`);
      }
    }
    if (isReviewChallenge(item)) {
      const lineCount = snippetLines(item.snippetCode).length;
      const owner = new Map<number, string>();
      const findingIds = new Set<string>();
      for (const f of item.findings) {
        if (findingIds.has(f.id)) issue(where, `duplicate finding id "${f.id}"`);
        findingIds.add(f.id);
        for (const line of f.lines) {
          if (line > lineCount) issue(where, `finding "${f.id}" points at line ${line}, but the snippet has ${lineCount} lines`);
          const other = owner.get(line);
          if (other) issue(where, `line ${line} belongs to both "${other}" and "${f.id}"`);
          owner.set(line, f.id);
        }
      }
      if (item.type === 'debug-detective' && item.findings.some((f) => f.category !== 'bug')) issue(where, 'detective findings must be bugs');
      if (item.question && item.question.answer.some((a) => a >= item.question!.options.length)) issue(where, 'question answer out of range');
      const testIds = new Set<string>();
      for (const t of item.tests) {
        if (testIds.has(t.id)) issue(where, `duplicate test id "${t.id}"`);
        testIds.add(t.id);
        if (pack.manifest.language !== 'python' && (t.kind === 'call' || t.kind === 'raises') && Object.keys(t.kwargs).length > 0) {
          issue(where, `test "${t.id}" uses kwargs, which only Python supports`);
        }
      }
    }
    if (isCodeChallenge(item)) {
      if (item.type === 'test-writing') {
        if (!item.mutation) issue(where, 'test-writing needs a "mutation" block');
        if (pack.manifest.language === 'python' && item.mutation && !/^[A-Za-z_]\w*$/.test(item.mutation.module)) {
          issue(where, `module "${item.mutation.module}" is not an importable Python name`);
        }
        const ids = new Set<string>();
        for (const m of item.mutation?.mutants ?? []) {
          if (ids.has(m.id)) issue(where, `duplicate mutant id "${m.id}"`);
          ids.add(m.id);
        }
      } else {
        if (item.mutation) issue(where, '"mutation" is only allowed for test-writing missions');
        if (item.tests.length === 0) issue(where, 'needs at least one test');
      }
      if (item.extraFiles.length) {
        const ext = LANGUAGE_INFO[pack.manifest.language].extension;
        const names = new Set<string>();
        for (const f of item.extraFiles) {
          if (names.has(f.name)) issue(where, `duplicate mission file "${f.name}"`);
          names.add(f.name);
          if (!f.name.endsWith(ext)) issue(where, `mission file "${f.name}" must end with ${ext}`);
        }
      }
      for (const message of tierIssues(item)) issue(where, message);
      if (item.type === 'broken-system') {
        if (item.extraFiles.length === 0) issue(where, 'broken-system needs several files ("files")');
        if (item.bugCount < 2) issue(where, 'broken-system needs bugCount ≥ 2 (connected faults)');
      }
      const supported = QUALITY_RULES_BY_LANGUAGE[pack.manifest.language];
      for (const rule of [...item.quality, ...item.bonus.map((b) => b.rule)]) {
        if (!supported.includes(rule.rule)) issue(where, `quality rule "${rule.rule}" is not available for ${pack.manifest.language}`);
      }
      if (pack.manifest.language !== 'python') {
        for (const t of item.tests) {
          if ((t.kind === 'call' || t.kind === 'raises') && Object.keys(t.kwargs).length > 0) {
            issue(where, `test "${t.id}" uses kwargs, which only Python supports`);
          }
        }
      }
      const testIds = new Set<string>();
      for (const t of item.tests) {
        if (testIds.has(t.id)) issue(where, `duplicate test id "${t.id}"`);
        testIds.add(t.id);
        if (t.kind === 'raises' && !t.function && !t.expr) issue(where, `raises test "${t.id}" needs function or expr`);
      }
      const staged = item.type === 'boss' || item.type === 'project';
      if (staged && item.stages.length === 0) issue(where, `${item.type} needs stages`);
      if (item.type === 'boss' && !item.boss) issue(where, 'boss needs a "boss" block');
      const stageIds = new Set(item.stages.map((s) => s.id));
      for (const t of item.tests) {
        if (staged && !t.stage) issue(where, `test "${t.id}" needs a stage`);
        if (t.stage && !stageIds.has(t.stage)) issue(where, `test "${t.id}" references unknown stage "${t.stage}"`);
      }
      if (pack.trust === 'external') {
        for (const t of item.tests) {
          if (t.kind === 'expr' || (t.kind === 'raises' && t.expr) || ('setup' in t && t.setup)) {
            issue(where, `test "${t.id}" uses expression code, which external packs may not do without sandbox consent`);
          }
        }
      }
    }
  }
  for (const mod of pack.modules) {
    for (const p of mod.placement) {
      if (!mod.items.includes(p)) issue(`module:${mod.id}`, `placement item "${p}" is not part of the module`);
    }
  }
}

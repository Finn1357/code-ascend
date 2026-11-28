/**
 * In-memory index over loaded packs. Pure.
 */
import { languageForFence, type LanguageId } from './languages';
import type { Challenge, ContentItem, Lesson, LessonBlock, ResolvedModule, ResolvedPack, SkillNodeDef } from './schema';
import type { ContentIssue } from './packLoader';

export class ContentRegistry {
  readonly packs: ResolvedPack[];
  readonly issues: ContentIssue[];
  private readonly items = new Map<string, ContentItem>();
  private readonly nodes = new Map<string, SkillNodeDef>();
  private readonly modules = new Map<string, ResolvedModule>();
  private readonly bySkill = new Map<string, ContentItem[]>();
  private readonly order = new Map<string, number>();

  constructor(packs: ResolvedPack[], issues: ContentIssue[] = []) {
    this.packs = packs;
    this.issues = issues;
    let position = 0;
    for (const pack of packs) {
      for (const node of pack.skillTree.nodes) this.nodes.set(node.id, node);
      for (const item of [...pack.lessons, ...pack.challenges]) {
        this.items.set(item.id, item);
        const primary = item.skills[0];
        if (primary) {
          const list = this.bySkill.get(primary) ?? [];
          list.push(item);
          this.bySkill.set(primary, list);
        }
      }
      for (const mod of pack.modules) {
        this.modules.set(`${pack.manifest.id}:${mod.id}`, mod);
        for (const itemId of mod.items) this.order.set(itemId, position++);
      }
    }
    for (const list of this.bySkill.values()) list.sort((a, b) => this.position(a.id) - this.position(b.id));
  }

  static empty(): ContentRegistry {
    return new ContentRegistry([]);
  }

  get(id: string): ContentItem | undefined {
    return this.items.get(id);
  }

  lesson(id: string): Lesson | undefined {
    const item = this.items.get(id);
    return item?.kind === 'lesson' ? item : undefined;
  }

  challenge(id: string): Challenge | undefined {
    const item = this.items.get(id);
    return item?.kind === 'challenge' ? item : undefined;
  }

  allItems(): ContentItem[] {
    return [...this.items.values()].sort((a, b) => this.position(a.id) - this.position(b.id));
  }

  allChallenges(): Challenge[] {
    return this.allItems().filter((i): i is Challenge => i.kind === 'challenge');
  }

  allLessons(): Lesson[] {
    return this.allItems().filter((i): i is Lesson => i.kind === 'lesson');
  }

  skillNode(id: string): SkillNodeDef | undefined {
    return this.nodes.get(id);
  }

  allSkillNodes(): SkillNodeDef[] {
    return [...this.nodes.values()];
  }

  /** Items whose primary skill is `skillId`, in path order. */
  itemsForSkill(skillId: string): ContentItem[] {
    return this.bySkill.get(skillId) ?? [];
  }

  module(packId: string, moduleId: string): ResolvedModule | undefined {
    return this.modules.get(`${packId}:${moduleId}`);
  }

  moduleOf(item: ContentItem): ResolvedModule | undefined {
    return this.module(item.packId, item.moduleId);
  }

  allModules(): ResolvedModule[] {
    return this.packs.flatMap((p) => p.modules);
  }

  position(itemId: string): number {
    return this.order.get(itemId) ?? Number.MAX_SAFE_INTEGER;
  }

  languages(): LanguageId[] {
    return [...new Set(this.packs.map((p) => p.manifest.language))];
  }

  /** Retrieval-practice questions (lesson checks + quiz questions) for a skill. */
  reviewQuestions(skillId: string): ReviewQuestion[] {
    const out: ReviewQuestion[] = [];
    for (const item of this.allItems()) {
      if (!item.skills.includes(skillId)) continue;
      if (item.kind === 'lesson') {
        for (const block of item.blocks) {
          if (block.type === 'code' && isPredictable(block)) {
            out.push({
              kind: 'predict',
              id: `${item.id}#${block.id}`,
              skillId,
              sourceId: item.id,
              sourceTitle: item.title,
              prompt: 'What does this code print?',
              code: block.code,
              language: languageForFence(block.language) ?? item.language,
              options: [],
              answer: [],
              expected: block.expectedOutput ?? '',
              explanation: `That is the real output — verified by running the code. If it surprised you, revisit the lesson "${item.title}".`,
            });
          }
          if (block.type === 'check') {
            out.push({
              kind: 'choice',
              id: `${item.id}#${block.id}`,
              skillId,
              sourceId: item.id,
              sourceTitle: item.title,
              prompt: block.prompt,
              options: block.options,
              answer: block.answer,
              explanation: block.explanation,
            });
          }
        }
      } else if (item.type === 'quiz') {
        for (const q of item.questions) {
          out.push({
            kind: 'choice',
            id: `${item.id}#${q.id}`,
            skillId,
            sourceId: item.id,
            sourceTitle: item.title,
            prompt: q.prompt,
            ...(q.code !== undefined ? { code: q.code } : {}),
            options: q.options,
            answer: q.answer,
            explanation: q.explanation,
          });
        }
      }
    }
    return out;
  }
}

export interface ReviewQuestion {
  /** choice: pick options · predict: type the exact output of `code` */
  kind: 'choice' | 'predict';
  id: string;
  skillId: string;
  sourceId: string;
  sourceTitle: string;
  prompt: string;
  code?: string;
  language?: LanguageId;
  options: string[];
  answer: number[];
  /** predict: the verified output */
  expected?: string;
  explanation: string;
}

const READS_INPUT = /\binput\s*\(|readFileSync\(\s*0|\bprompt\s*\(/;

/**
 * Lesson examples usable as "what does this print?" reviews: runnable, with a verified output block
 * (content tests run every one of them), short enough to trace mentally and without input.
 */
export function isPredictable(block: Extract<LessonBlock, { type: 'code' }>): boolean {
  const output = block.expectedOutput?.replace(/\s+$/, '') ?? '';
  return (
    block.runnable &&
    output.length > 0 &&
    block.code.split('\n').length <= 14 &&
    output.split('\n').length <= 8 &&
    !READS_INPUT.test(block.code)
  );
}

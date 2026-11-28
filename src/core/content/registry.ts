/**
 * In-memory index over loaded packs. Pure.
 */
import type { LanguageId } from './languages';
import type { Challenge, ContentItem, Lesson, ResolvedModule, ResolvedPack, SkillNodeDef } from './schema';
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
          if (block.type === 'check') {
            out.push({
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
  id: string;
  skillId: string;
  sourceId: string;
  sourceTitle: string;
  prompt: string;
  code?: string;
  options: string[];
  answer: number[];
  explanation: string;
}

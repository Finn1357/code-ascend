/**
 * Parses lesson Markdown (frontmatter + Markdown subset + fenced code + ::: directives)
 * into typed blocks. See CONTENT_SCHEMA.md §5.
 */
import type { LessonBlock } from './schema';

export interface ParsedLesson {
  frontmatter: Record<string, unknown>;
  blocks: LessonBlock[];
}

export class LessonParseError extends Error {
  constructor(
    message: string,
    readonly line: number,
  ) {
    super(`line ${line}: ${message}`);
  }
}

const CALLOUTS = new Set(['tip', 'warning', 'nexus', 'info', 'mistake', 'try']);
type CalloutVariant = 'tip' | 'warning' | 'nexus' | 'info' | 'mistake' | 'try';

/** `- \`fragment\` — explanation` (double backticks allow fragments that contain a backtick). */
const PART = /^-\s+(`+)\s?(.+?)\s?\1(?:\s*(?:—|–|:|-)\s*|\s+)(.+)$/;

/** Splits `code` into plain text and the fragments of `parts` (every occurrence; earlier parts win overlaps). */
export function breakdownSegments(code: string, fragments: string[]): { text: string; part?: number }[] {
  const claimed: { start: number; end: number; part: number }[] = [];
  fragments.forEach((fragment, part) => {
    let from = 0;
    for (;;) {
      const start = code.indexOf(fragment, from);
      if (start < 0) break;
      const end = start + fragment.length;
      if (!claimed.some((c) => start < c.end && end > c.start)) claimed.push({ start, end, part });
      from = start + Math.max(1, fragment.length);
    }
  });
  claimed.sort((a, b) => a.start - b.start);
  const segments: { text: string; part?: number }[] = [];
  let pos = 0;
  for (const c of claimed) {
    if (c.start > pos) segments.push({ text: code.slice(pos, c.start) });
    segments.push({ text: code.slice(c.start, c.end), part: c.part });
    pos = c.end;
  }
  if (pos < code.length) segments.push({ text: code.slice(pos) });
  return segments;
}

/** `:::breakdown` — one fenced code block, then one `- \`fragment\` explanation` line per part. */
function parseBreakdown(body: string[], startLine: number, id: string): LessonBlock {
  let i = 0;
  while (i < body.length && (body[i] ?? '').trim() === '') i++;
  const fence = /^```\s*([\w+-]*)\s*$/.exec(body[i] ?? '');
  if (!fence) throw new LessonParseError(':::breakdown starts with a fenced code block', startLine + i + 1);
  const codeLines: string[] = [];
  i++;
  while (i < body.length && !/^```\s*$/.test(body[i] ?? '')) codeLines.push(body[i++] ?? '');
  if (i >= body.length) throw new LessonParseError('code fence in :::breakdown is not closed', startLine);
  i++;
  const code = codeLines.join('\n');
  const parts: { fragment: string; text: string }[] = [];
  for (; i < body.length; i++) {
    const line = (body[i] ?? '').trimEnd();
    if (line.trim() === '') continue;
    const m = PART.exec(line.trim());
    if (m) {
      const fragment = m[2] ?? '';
      if (!code.includes(fragment)) throw new LessonParseError(`breakdown part \`${fragment}\` does not occur in the code`, startLine + i + 1);
      parts.push({ fragment, text: (m[3] ?? '').trim() });
    } else if (parts.length && /^\s+\S/.test(line)) {
      parts[parts.length - 1]!.text += ` ${line.trim()}`;
    } else {
      throw new LessonParseError(`unexpected line in :::breakdown: "${line}" (use "- \`fragment\` explanation")`, startLine + i + 1);
    }
  }
  if (parts.length === 0) throw new LessonParseError(':::breakdown needs at least one "- `fragment` explanation" line', startLine);
  return { type: 'breakdown', id, language: fence[1] || 'text', code, parts, segments: breakdownSegments(code, parts.map((p) => p.fragment)) };
}

function parseScalar(raw: string): unknown {
  const value = raw.trim();
  if (value.startsWith('[') && value.endsWith(']')) {
    const inner = value.slice(1, -1).trim();
    return inner === '' ? [] : inner.split(',').map((part) => parseScalar(part));
  }
  if (/^-?\d+(\.\d+)?$/.test(value)) return Number(value);
  if (value === 'true' || value === 'false') return value === 'true';
  if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
    return value.slice(1, -1);
  }
  return value;
}

export function parseFrontmatter(lines: string[]): { data: Record<string, unknown>; bodyStart: number } {
  if (lines[0]?.trim() !== '---') return { data: {}, bodyStart: 0 };
  const data: Record<string, unknown> = {};
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i] ?? '';
    if (line.trim() === '---') return { data, bodyStart: i + 1 };
    if (line.trim() === '' || line.trim().startsWith('#')) continue;
    const idx = line.indexOf(':');
    if (idx <= 0) throw new LessonParseError(`invalid frontmatter line "${line}"`, i + 1);
    data[line.slice(0, idx).trim()] = parseScalar(line.slice(idx + 1));
  }
  throw new LessonParseError('frontmatter is not closed with ---', 1);
}

function parseCheck(body: string[], startLine: number, id: string): LessonBlock {
  const prompt: string[] = [];
  const options: string[] = [];
  const answer: number[] = [];
  const explanation: string[] = [];
  let section: 'prompt' | 'options' | 'explanation' = 'prompt';
  body.forEach((rawLine, offset) => {
    const line = rawLine.trimEnd();
    if (line.trim() === '') return;
    if (line.startsWith('?')) {
      section = 'prompt';
      prompt.push(line.slice(1).trim());
    } else if (line.startsWith('- ')) {
      section = 'options';
      let text = line.slice(2).trim();
      const marked = /^\[(x|X)\]\s*/.exec(text);
      if (marked) {
        answer.push(options.length);
        text = text.slice(marked[0].length);
      }
      options.push(text);
    } else if (line.startsWith('>')) {
      section = 'explanation';
      explanation.push(line.slice(1).trim());
    } else if (section === 'prompt') {
      prompt.push(line.trim());
    } else if (section === 'explanation') {
      explanation.push(line.trim());
    } else {
      throw new LessonParseError(`unexpected line in check block: "${line}"`, startLine + offset + 1);
    }
  });
  if (prompt.length === 0) throw new LessonParseError('check block needs a "?" prompt', startLine);
  if (options.length < 2) throw new LessonParseError('check block needs at least two options', startLine);
  if (answer.length === 0) throw new LessonParseError('check block needs at least one [x] answer', startLine);
  if (explanation.length === 0) throw new LessonParseError('check block needs a ">" explanation', startLine);
  return { type: 'check', id, prompt: prompt.join(' '), options, answer, explanation: explanation.join(' ') };
}

export function parseLesson(source: string): ParsedLesson {
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  const { data, bodyStart } = parseFrontmatter(lines);
  const blocks: LessonBlock[] = [];
  let markdown: string[] = [];
  let blockIndex = 0;
  let checkIndex = 0;
  const nextId = () => `b${++blockIndex}`;

  const flushMarkdown = () => {
    const text = markdown.join('\n').trim();
    if (text) blocks.push({ type: 'markdown', id: nextId(), text });
    markdown = [];
  };

  let i = bodyStart;
  while (i < lines.length) {
    const line = lines[i] ?? '';
    const fence = /^```\s*([\w+-]*)\s*(.*)$/.exec(line);
    const directive = /^:::\s*([a-z]+)\s*([a-z0-9-]*)\s*$/.exec(line);
    if (fence) {
      flushMarkdown();
      const language = fence[1] || 'text';
      const meta = (fence[2] ?? '').split(/\s+/).filter(Boolean);
      const codeLines: string[] = [];
      const start = i + 1;
      i++;
      while (i < lines.length && !/^```\s*$/.test(lines[i] ?? '')) {
        codeLines.push(lines[i] ?? '');
        i++;
      }
      if (i >= lines.length) throw new LessonParseError('code fence is not closed', start);
      i++; // closing fence
      const code = codeLines.join('\n');
      const previous = blocks[blocks.length - 1];
      if (language === 'output') {
        if (!previous || previous.type !== 'code' || !previous.runnable) {
          throw new LessonParseError('```output must directly follow a runnable code block', start);
        }
        previous.expectedOutput = code;
        continue;
      }
      blocks.push({ type: 'code', id: nextId(), language, code, runnable: meta.includes('run') });
      continue;
    }
    if (directive) {
      flushMarkdown();
      const name = directive[1] ?? '';
      const explicitId = directive[2] ?? '';
      const start = i + 1;
      const body: string[] = [];
      i++;
      while (i < lines.length && (lines[i] ?? '').trim() !== ':::') {
        body.push(lines[i] ?? '');
        i++;
      }
      if (i >= lines.length) throw new LessonParseError(`:::${name} is not closed`, start);
      i++;
      if (name === 'check') {
        checkIndex++;
        blocks.push(parseCheck(body, start, explicitId || `check-${checkIndex}`));
      } else if (CALLOUTS.has(name)) {
        blocks.push({
          type: 'callout',
          id: nextId(),
          variant: name as CalloutVariant,
          text: body.join('\n').trim(),
        });
      } else if (name === 'breakdown') {
        blocks.push(parseBreakdown(body, start, nextId()));
      } else {
        throw new LessonParseError(`unknown directive :::${name}`, start);
      }
      continue;
    }
    markdown.push(line);
    i++;
  }
  flushMarkdown();
  return { frontmatter: data, blocks };
}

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

const CALLOUTS = new Set(['tip', 'warning', 'nexus', 'info']);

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
          variant: name as 'tip' | 'warning' | 'nexus' | 'info',
          text: body.join('\n').trim(),
        });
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

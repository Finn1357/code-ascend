import { describe, expect, it } from 'vitest';
import { LessonParseError, parseLesson } from '../../src/core/content/lessonParser';

const lesson = (body: string) => `---\nid: x\ntitle: T\nskills: [py.a, py.b]\nminutes: 4\nsummary: S\n---\n${body}`;

describe('lesson parser', () => {
  it('parses frontmatter scalars and arrays', () => {
    const { frontmatter } = parseLesson(lesson('Hi'));
    expect(frontmatter).toEqual({ id: 'x', title: 'T', skills: ['py.a', 'py.b'], minutes: 4, summary: 'S' });
  });

  it('splits markdown, runnable code and attaches expected output', () => {
    const { blocks } = parseLesson(lesson('Intro text\n\n```python run\nprint(1)\n```\n\n```output\n1\n```\n\nOutro'));
    expect(blocks.map((b) => b.type)).toEqual(['markdown', 'code', 'markdown']);
    expect(blocks[1]).toMatchObject({ type: 'code', language: 'python', runnable: true, code: 'print(1)', expectedOutput: '1' });
  });

  it('parses check blocks with multiple answers and explicit ids', () => {
    const { blocks } = parseLesson(lesson(':::check my-id\n? Which?\n- a\n- [x] b\n- [X] c\n> because\n:::'));
    expect(blocks[0]).toEqual({ type: 'check', id: 'my-id', prompt: 'Which?', options: ['a', 'b', 'c'], answer: [1, 2], explanation: 'because' });
  });

  it('numbers checks without explicit ids', () => {
    const { blocks } = parseLesson(lesson(':::check\n? A\n- [x] 1\n- 2\n> e\n:::\n\n:::check\n? B\n- 1\n- [x] 2\n> e\n:::'));
    expect(blocks.map((b) => b.id)).toEqual(['check-1', 'check-2']);
  });

  it('parses callouts', () => {
    const { blocks } = parseLesson(lesson(':::tip\nUse **this**.\n:::'));
    expect(blocks[0]).toMatchObject({ type: 'callout', variant: 'tip', text: 'Use **this**.' });
  });

  it('parses the common-mistake and experiment callouts', () => {
    const { blocks } = parseLesson(lesson(':::mistake\n`=` assigns.\n:::\n\n:::try\nChange the 7.\n:::'));
    expect(blocks.map((b) => (b.type === 'callout' ? b.variant : b.type))).toEqual(['mistake', 'try']);
  });

  it('parses a syntax breakdown into parts and highlighted segments', () => {
    const body = [
      ':::breakdown',
      '```python',
      'label = f"CH-{channel:02d}"',
      '```',
      '- `f"` — the f prefix makes it an f-string',
      '- `{channel:02d}` — a placeholder:',
      '  value, then the format after the colon',
      '- `` `x` `` code with a backtick is not in this code',
      ':::',
    ].join('\n');
    expect(() => parseLesson(lesson(body))).toThrow(/does not occur in the code/);
    const ok = parseLesson(lesson(body.replace('- `` `x` `` code with a backtick is not in this code\n', ''))).blocks[0];
    expect(ok).toMatchObject({
      type: 'breakdown',
      language: 'python',
      parts: [
        { fragment: 'f"', text: 'the f prefix makes it an f-string' },
        { fragment: '{channel:02d}', text: 'a placeholder: value, then the format after the colon' },
      ],
    });
    if (ok?.type !== 'breakdown') throw new Error('not a breakdown');
    expect(ok.segments).toEqual([{ text: 'label = ' }, { text: 'f"', part: 0 }, { text: 'CH-' }, { text: '{channel:02d}', part: 1 }, { text: '"' }]);
    // the segments always add up to the original code
    expect(ok.segments.map((s) => s.text).join('')).toBe(ok.code);
  });

  it('highlights every occurrence of a fragment and lets earlier parts win overlaps', async () => {
    const { breakdownSegments } = await import('../../src/core/content/lessonParser');
    const segments = breakdownSegments('a + a + ab', ['ab', 'a']);
    expect(segments).toEqual([{ text: 'a', part: 1 }, { text: ' + ' }, { text: 'a', part: 1 }, { text: ' + ' }, { text: 'ab', part: 0 }]);
  });

  it.each([
    ['unclosed fence', '```python\nprint(1)'],
    ['output without runnable block', '```output\n1\n```'],
    ['check without answer', ':::check\n? Q\n- a\n- b\n> e\n:::'],
    ['unknown directive', ':::magic\nx\n:::'],
    ['breakdown without code', ':::breakdown\n- `x` y\n:::'],
    ['breakdown without parts', ':::breakdown\n```js\nlet x = 1;\n```\n:::'],
    ['breakdown with a free text line', ':::breakdown\n```js\nlet x = 1;\n```\nsome text\n:::'],
  ])('rejects %s', (_name, body) => {
    expect(() => parseLesson(lesson(body))).toThrow(LessonParseError);
  });
});

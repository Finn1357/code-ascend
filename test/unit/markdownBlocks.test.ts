import { describe, expect, it } from 'vitest';
import { parseBlocks, splitRow } from '../../src/webview/markdownBlocks';

describe('markdown blocks', () => {
  it('parses a pipe table with alignment, keeping pipes inside inline code', () => {
    const blocks = parseBlocks(['Intro', '', '| Part | Example |', '|:---|---:|', '| align | `<` `>` |', '| or | `a | b` |', '', 'After'].join('\n'));
    expect(blocks.map((b) => b.kind)).toEqual(['p', 'table', 'p']);
    expect(blocks[1]).toEqual({ kind: 'table', head: ['Part', 'Example'], align: ['left', 'right'], rows: [['align', '`<` `>`'], ['or', '`a | b`']] });
  });

  it('pads short rows and needs the rule line to start a table', () => {
    expect(splitRow('| a | b \\| c |')).toEqual(['a', 'b | c']);
    const table = parseBlocks('| a | b |\n|---|---|\n| only |')[0];
    expect(table).toMatchObject({ kind: 'table', rows: [['only', '']] });
    expect(parseBlocks('| not | a table |')[0]).toEqual({ kind: 'p', text: '| not | a table |' });
  });

  it('keeps lists, headings and code as before', () => {
    const kinds = parseBlocks('## Title\n- a\n- b\n\n```py\nx = 1\n```\n1. one').map((b) => b.kind);
    expect(kinds).toEqual(['h', 'ul', 'code', 'ol']);
  });
});

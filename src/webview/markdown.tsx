/**
 * Safe Markdown subset → React elements (no innerHTML). Supports paragraphs, ##/### headings,
 * -/1. lists, fenced code, pipe tables, `code`, **bold**, *emphasis*. Block parsing: markdownBlocks.ts.
 */
import { Fragment, type ReactNode } from 'react';
import { CodeBlock } from './design/components';
import { parseBlocks } from './markdownBlocks';

function inline(text: string, keyPrefix: string): ReactNode[] {
  const out: ReactNode[] = [];
  const pattern = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*\s][^*]*\*)/g;
  let last = 0;
  let match: RegExpExecArray | null;
  let i = 0;
  while ((match = pattern.exec(text))) {
    if (match.index > last) out.push(text.slice(last, match.index));
    const token = match[0];
    const key = `${keyPrefix}-${i++}`;
    if (token.startsWith('`')) out.push(<code key={key} className="ca-inline-code">{token.slice(1, -1)}</code>);
    else if (token.startsWith('**')) out.push(<strong key={key}>{token.slice(2, -2)}</strong>);
    else out.push(<em key={key}>{token.slice(1, -1)}</em>);
    last = match.index + token.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function Inline({ text }: { text: string }) {
  return <>{inline(text, 'i')}</>;
}

export function Markdown({ text, className }: { text: string; className?: string }) {
  const blocks = parseBlocks(text);
  return (
    <div className={`ca-md ${className ?? ''}`}>
      {blocks.map((b, i) => {
        const key = `b${i}`;
        switch (b.kind) {
          case 'p':
            return <p key={key}>{inline(b.text, key)}</p>;
          case 'h':
            return b.level === 2 ? <h2 key={key}>{inline(b.text, key)}</h2> : <h3 key={key}>{inline(b.text, key)}</h3>;
          case 'ul':
            return (
              <ul key={key}>
                {b.items.map((item, j) => (
                  <li key={j}>{inline(item, `${key}-${j}`)}</li>
                ))}
              </ul>
            );
          case 'ol':
            return (
              <ol key={key}>
                {b.items.map((item, j) => (
                  <li key={j}>{inline(item, `${key}-${j}`)}</li>
                ))}
              </ol>
            );
          case 'code':
            return (
              <Fragment key={key}>
                <CodeBlock code={b.code} language={b.lang} />
              </Fragment>
            );
          case 'table':
            return (
              <div key={key} className="ca-md-table" role="region" aria-label={b.head.join(', ')} tabIndex={0}>
                <table>
                  <thead>
                    <tr>
                      {b.head.map((h, j) => (
                        <th key={j} scope="col" style={b.align[j] ? { textAlign: b.align[j] } : undefined}>
                          {inline(h, `${key}-h${j}`)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {b.rows.map((row, r) => (
                      <tr key={r}>
                        {row.map((cell, j) => (
                          <td key={j} style={b.align[j] ? { textAlign: b.align[j] } : undefined}>
                            {inline(cell, `${key}-${r}-${j}`)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
        }
      })}
    </div>
  );
}

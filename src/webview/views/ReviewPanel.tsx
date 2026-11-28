/** Code review & debugging detective: flag lines in a read-only snippet (keyboard and mouse), pick categories, answer the root cause. */
import { useMemo, useRef, useState, type KeyboardEvent } from 'react';
import type { ChallengeView as Challenge } from '../../shared/viewModels';
import { send } from '../bridge';
import { Button, Card, SectionTitle, Tag } from '../design/components';
import { Icon } from '../design/icons';
import { useT } from '../i18n';
import { Markdown } from '../markdown';
import { useStore } from '../store';
import { OptionList } from './LessonView';

type LineState = 'flagged' | 'found' | 'wrong' | 'finding' | undefined;

function splitLines(code: string): string[] {
  return code.replace(/\r\n?/g, '\n').replace(/\n$/, '').split('\n');
}

/** Evidence of a debugging-detective case: the real output of the failing program. */
export function Evidence({ challenge }: { challenge: Challenge }) {
  const { t } = useT();
  const evidence = challenge.review?.evidence;
  if (!evidence) return null;
  return (
    <section>
      <SectionTitle>{t('cr.evidence')}</SectionTitle>
      <div className="ca-terminal">
        <div className="ca-terminal__bar">
          <span className="ca-terminal__dots" aria-hidden>
            <i />
            <i />
            <i />
          </span>
          <span className="ca-grow ca-mono">$ {evidence.command}</span>
        </div>
        <pre className="ca-wrap">
          {evidence.stdin !== undefined ? <span className="ca-faint">{`${t('cr.evidence.input')}: ${JSON.stringify(evidence.stdin)}\n`}</span> : null}
          {evidence.stdout}
          {evidence.error ? <span className="ca-danger">{`${evidence.stdout && !evidence.stdout.endsWith('\n') ? '\n' : ''}${evidence.error}`}</span> : null}
        </pre>
      </div>
      <p className="ca-faint" style={{ fontSize: 'var(--ca-fs-xs)', marginTop: 'var(--ca-s-2)' }}>
        {t('cr.evidence.note')}
      </p>
    </section>
  );
}

export function ReviewPanel({ challenge }: { challenge: Challenge }) {
  const { t } = useT();
  const review = challenge.review!;
  const feedback = useStore((s) => s.answers[challenge.id]?.review);
  const solved = challenge.progress.solved;
  const detective = challenge.type === 'debug-detective';
  const [marks, setMarks] = useState<Record<number, string>>({});
  const [answer, setAnswer] = useState<number[]>([]);
  const lineRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const lines = useMemo(() => splitLines(review.snippet), [review.snippet]);
  const defaultCategory = review.categories[0] ?? 'bug';

  const findingAt = useMemo(() => {
    const map = new Map<number, { title: string; category: string }>();
    for (const f of review.findings ?? []) for (const l of f.lines) map.set(l, { title: f.title, category: f.category });
    return map;
  }, [review.findings]);
  const foundLines = new Set(feedback?.found.flatMap((f) => f.lines) ?? []);
  const wrongLines = new Set(feedback?.wrongCategoryLines ?? []);

  const stateOf = (n: number): LineState => {
    if (findingAt.has(n)) return marks[n] !== undefined || foundLines.has(n) ? 'found' : 'finding';
    if (marks[n] === undefined) return undefined;
    if (foundLines.has(n)) return 'found';
    if (wrongLines.has(n)) return 'wrong';
    return 'flagged';
  };

  const toggle = (n: number) =>
    setMarks((m) => {
      const next = { ...m };
      if (next[n] !== undefined) delete next[n];
      else next[n] = defaultCategory;
      return next;
    });

  const onLineKey = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const delta = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (!delta) return;
    e.preventDefault();
    lineRefs.current[Math.min(lines.length - 1, Math.max(0, index + delta))]?.focus();
  };

  const flagged = Object.keys(marks)
    .map(Number)
    .sort((a, b) => a - b);
  const canSubmit = flagged.length > 0 && (!review.question || answer.length > 0);
  const submit = () =>
    send({
      type: 'challenge.review',
      challengeId: challenge.id,
      marks: flagged.map((line) => ({ line, category: (marks[line] ?? defaultCategory) as 'bug' })),
      ...(review.question ? { answer } : {}),
    });

  return (
    <Card>
      <SectionTitle>{t(`cr.title.${challenge.type}`)}</SectionTitle>
      {!solved ? (
        <p className="ca-muted" style={{ marginTop: 0, fontSize: 'var(--ca-fs-sm)' }}>
          {t(`cr.instructions.${challenge.type}`, { n: review.findingCount, fp: review.maxFalsePositives })}
        </p>
      ) : null}
      <div className="ca-terminal">
        <div className="ca-terminal__bar">
          <span className="ca-terminal__dots" aria-hidden>
            <i />
            <i />
            <i />
          </span>
          <span className="ca-grow ca-mono">{review.fileName}</span>
        </div>
        <div className="ca-review-code" role="group" aria-label={t('cr.codeLabel')}>
          {lines.map((text, i) => {
            const n = i + 1;
            const state = stateOf(n);
            const finding = findingAt.get(n);
            return (
              <button
                key={n}
                ref={(el) => {
                  lineRefs.current[i] = el;
                }}
                type="button"
                className="ca-review-line"
                data-state={state}
                aria-pressed={marks[n] !== undefined}
                aria-label={`${t('cr.line', { n })}: ${text.trim() || '—'}${finding ? ` — ${finding.title}` : ''}`}
                disabled={solved}
                onClick={() => toggle(n)}
                onKeyDown={(e) => onLineKey(e, i)}
              >
                <span className="ca-review-line__no" aria-hidden>
                  {n}
                </span>
                <span className="ca-review-line__flag" aria-hidden>
                  {state === 'found' || state === 'finding' ? '✓' : state === 'wrong' ? '?' : state === 'flagged' ? '⚑' : ''}
                </span>
                <span className="ca-review-line__code">{text || ' '}</span>
              </button>
            );
          })}
        </div>
      </div>

      {!solved ? (
        <div className="ca-stack" style={{ marginTop: 'var(--ca-s-4)' }}>
          <div className="ca-label" style={{ margin: 0 }}>
            {t('cr.flags')}
          </div>
          {flagged.length === 0 ? <p className="ca-faint" style={{ margin: 0, fontSize: 'var(--ca-fs-sm)' }}>{t('cr.noFlags')}</p> : null}
          {flagged.map((n) => (
            <div key={n} className="ca-review-flag">
              <span className="ca-mono ca-accent" style={{ minWidth: 64 }}>
                {t('cr.line', { n })}
              </span>
              <code className="ca-grow ca-mono ca-muted ca-review-flag__code">{(lines[n - 1] ?? '').trim()}</code>
              {review.categories.length ? (
                <select
                  className="ca-select"
                  aria-label={t('cr.category', { n })}
                  value={marks[n]}
                  onChange={(e) => setMarks((m) => ({ ...m, [n]: e.target.value }))}
                >
                  {review.categories.map((c) => (
                    <option key={c} value={c}>
                      {t(`cr.cat.${c}`)}
                    </option>
                  ))}
                </select>
              ) : null}
              <button type="button" className="ca-icon-btn" aria-label={t('cr.remove', { n })} title={t('cr.remove', { n })} onClick={() => toggle(n)}>
                <Icon name="x" size={14} />
              </button>
            </div>
          ))}
        </div>
      ) : null}

      {review.question ? (
        <div style={{ marginTop: 'var(--ca-s-4)' }}>
          <div className="ca-label">{t('cr.question')}</div>
          <div style={{ fontWeight: 650 }}>
            <Markdown text={review.question.prompt} />
          </div>
          <OptionList
            name={review.question.prompt}
            options={review.question.options}
            multi={review.question.multi}
            selected={solved && review.answer ? review.answer : answer}
            disabled={solved}
            onToggle={(i) => setAnswer((a) => (review.question?.multi ? (a.includes(i) ? a.filter((x) => x !== i) : [...a, i]) : [i]))}
            {...(review.answer ? { correct: review.answer } : {})}
          />
        </div>
      ) : null}

      {feedback && !solved ? (
        <div className="ca-stack" style={{ marginTop: 'var(--ca-s-4)' }} role="status">
          {feedback.found.map((f) => (
            <div key={f.id} className="ca-row ca-accent">
              <span aria-hidden>✓</span> {t('cr.fb.found', { title: f.title })}
            </div>
          ))}
          {feedback.wrongCategoryLines.length ? <div className="ca-warning">{t('cr.fb.wrongCategory', { lines: feedback.wrongCategoryLines.join(', ') })}</div> : null}
          {feedback.missed ? <div className="ca-warning">{t('cr.fb.missed', { n: feedback.missed })}</div> : null}
          {feedback.falsePositives > feedback.maxFalsePositives ? (
            <div className="ca-warning">{t('cr.fb.falsePositives', { n: feedback.falsePositives, max: feedback.maxFalsePositives })}</div>
          ) : null}
          {feedback.questionCorrect === false ? <div className="ca-warning">{t('cr.fb.question')}</div> : null}
        </div>
      ) : null}

      {solved ? (
        <div className="ca-feedback" role="status" style={{ marginTop: 'var(--ca-s-4)' }}>
          <strong>{detective ? t('cr.fb.correctCase') : t('cr.fb.correct')}</strong>
        </div>
      ) : (
        <div style={{ marginTop: 'var(--ca-s-4)' }}>
          <Button variant="primary" icon={detective ? 'target' : 'check'} disabled={!canSubmit} onClick={submit}>
            {detective ? t('cr.submitCase') : t('cr.submit')}
          </Button>
        </div>
      )}
    </Card>
  );
}

/** After solving or revealing: every finding with its explanation. */
export function ReviewFindings({ challenge }: { challenge: Challenge }) {
  const { t } = useT();
  const findings = challenge.review?.findings;
  if (!findings) return null;
  return (
    <section>
      <SectionTitle extra={`${findings.length}`}>{t('cr.findings')}</SectionTitle>
      <div className="ca-stack">
        {findings.map((f) => (
          <div key={f.id} className="ca-review-finding">
            <div className="ca-row-wrap">
              <strong>{f.title}</strong>
              <Tag tone={f.category === 'bug' ? 'danger' : f.category === 'security' ? 'warning' : 'accent-3'}>{t(`cr.cat.${f.category}`)}</Tag>
              <span className="ca-mono ca-muted" style={{ fontSize: 'var(--ca-fs-xs)' }}>
                {t('cr.lines', { lines: f.lines.join(', ') })}
              </span>
            </div>
            <Markdown text={f.explanation} />
          </div>
        ))}
      </div>
      <p className="ca-faint" style={{ fontSize: 'var(--ca-fs-xs)' }}>
        {t('cr.fixedNote')}
      </p>
    </section>
  );
}

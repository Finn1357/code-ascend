/** Memory Sync — spaced retrieval practice. */
import { useEffect, useState } from 'react';
import { send } from '../bridge';
import { Button, Card, CodeBlock, Empty, OutputBlock, ProgressBar } from '../design/components';
import { useT } from '../i18n';
import { Markdown } from '../markdown';
import { navigate, setState, useStore } from '../store';
import { OptionList } from './LessonView';
import { PageHead } from './common';

export function Review() {
  const { t } = useT();
  const review = useStore((s) => s.review);
  const [started, setStarted] = useState(false);
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<number[]>([]);
  const [text, setText] = useState('');
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    setState({ review: null });
    return () => {
      setState({ review: null });
    };
  }, []);

  const start = () => {
    setStarted(true);
    setIndex(0);
    setFinished(false);
    send({ type: 'review.start' });
  };

  const questions = review?.questions ?? [];
  const q = questions[index];
  const result = q ? review?.results[q.id] : undefined;
  const correctCount = Object.values(review?.results ?? {}).filter((r) => r.correct).length;

  const finish = () => {
    send({ type: 'review.finish' });
    setFinished(true);
  };

  return (
    <div className="ca-reading">
      <PageHead kicker={t('review.kicker')} title={t('review.title')} />
      {!started ? (
        <Card variant="hero">
          <p>{t('review.intro')}</p>
          <Button variant="primary" icon="sync" onClick={start} autoFocus>
            {t('review.start')}
          </Button>
        </Card>
      ) : finished ? (
        <Card variant="hero">
          <h2 style={{ marginBottom: 'var(--ca-s-3)' }}>{t('review.done')}</h2>
          <p>{t('review.summary', { correct: correctCount, total: questions.length })}</p>
          <Button variant="primary" icon="home" onClick={() => navigate('home')}>
            {t('nav.home')}
          </Button>
        </Card>
      ) : review && questions.length === 0 ? (
        <Empty>{t('review.empty')}</Empty>
      ) : q ? (
        <Card>
          <div className="ca-spread" style={{ marginBottom: 'var(--ca-s-3)' }}>
            <span className="ca-kicker">{t('review.question', { n: index + 1, total: questions.length })}</span>
            <span className="ca-muted" style={{ fontSize: 'var(--ca-fs-sm)' }}>
              {t('review.from', { source: q.sourceTitle, skill: q.skillTitle })}
            </span>
          </div>
          <ProgressBar value={index + (result ? 1 : 0)} max={questions.length} label={t('review.question', { n: index + 1, total: questions.length })} />
          <div style={{ fontWeight: 650, marginTop: 'var(--ca-s-4)' }}>
            <Markdown text={q.prompt} />
          </div>
          {q.code ? <CodeBlock code={q.code} {...(q.language ? { language: q.language } : {})} lineNumbers={q.kind === 'predict'} /> : null}
          {q.kind === 'predict' ? (
            <div className="ca-stack" style={{ marginTop: 'var(--ca-s-3)' }}>
              <label className="ca-label" htmlFor={`predict-${q.id}`} style={{ margin: 0 }}>
                {t('review.predict.label')}
              </label>
              <textarea
                id={`predict-${q.id}`}
                className="ca-textarea"
                rows={4}
                value={text}
                onChange={(e) => setText(e.target.value)}
                disabled={!!result}
                spellCheck={false}
              />
              {result?.expected !== undefined ? (
                <div className="ca-terminal">
                  <OutputBlock label={t('review.predict.actual')} text={result.expected} tone={result.correct ? 'accent' : undefined} />
                </div>
              ) : null}
            </div>
          ) : (
            <>
              {q.multi ? <div className="ca-muted" style={{ fontSize: 'var(--ca-fs-sm)' }}>{t('lesson.multi')}</div> : null}
              <OptionList
                name={q.prompt}
                options={q.options}
                multi={q.multi}
                selected={selected}
                disabled={!!result}
                onToggle={(i) => setSelected((s) => (q.multi ? (s.includes(i) ? s.filter((x) => x !== i) : [...s, i]) : [i]))}
                {...(result ? { correct: result.answer } : {})}
                wrong={result && !result.correct ? selected.filter((i) => !result.answer.includes(i)) : []}
              />
            </>
          )}
          {result ? (
            <div className={`ca-feedback ${result.correct ? '' : 'ca-feedback--wrong'}`} role="status">
              <strong>{result.correct ? t('lesson.correct') : t('lesson.wrong')}</strong>
              <Markdown text={result.explanation} />
            </div>
          ) : null}
          <div className="ca-row" style={{ marginTop: 'var(--ca-s-4)', justifyContent: 'flex-end' }}>
            {!result ? (
              <Button
                variant="primary"
                disabled={q.kind === 'predict' ? !text.trim() : !selected.length}
                onClick={() => send({ type: 'review.answer', questionId: q.id, answer: selected, ...(q.kind === 'predict' ? { text } : {}) })}
              >
                {t('review.submit')}
              </Button>
            ) : index + 1 < questions.length ? (
              <Button
                variant="primary"
                icon="chevron-right"
                onClick={() => {
                  setIndex((i) => i + 1);
                  setSelected([]);
                  setText('');
                }}
              >
                {t('review.next')}
              </Button>
            ) : (
              <Button variant="primary" icon="check" onClick={finish}>
                {t('review.finish')}
              </Button>
            )}
          </div>
        </Card>
      ) : (
        <div className="ca-loading" style={{ minHeight: 160 }}>
          {t('common.loading')}
        </div>
      )}
    </div>
  );
}

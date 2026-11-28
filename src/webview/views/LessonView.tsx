/** Interactive lesson: Markdown, runnable code (real execution), retrieval checks. */
import { useEffect, useState } from 'react';
import type { LessonBlockView, LessonCheckView, LessonView as Lesson, RunOutputView } from '../../shared/viewModels';
import { send } from '../bridge';
import { Button, Card, CodeBlock, OutputBlock, Tag } from '../design/components';
import { Icon } from '../design/icons';
import { useT } from '../i18n';
import { Markdown } from '../markdown';
import { navigate, useStore } from '../store';
import { openItem } from './common';

export function RunOutput({ output }: { output: RunOutputView }) {
  const { t } = useT();
  if (output.unavailable) return <OutputBlock label={t('run.unavailable')} text={output.unavailable} tone="danger" />;
  return (
    <>
      {output.syntax ? <OutputBlock label={t('run.syntax')} tone="danger" text={`${output.syntax.message}${output.syntax.line ? ` (line ${output.syntax.line})` : ''}\n${output.syntax.text}`} /> : null}
      {!output.syntax ? <OutputBlock label={`${t('lesson.output')} · ${Math.round(output.durationMs)} ms`} text={output.stdout} /> : null}
      {output.error ? <OutputBlock label={t('run.error')} tone="danger" text={output.error.traceback} /> : null}
      {output.timedOut ? <OutputBlock label="TIMEOUT" tone="danger" text={t('run.timeout')} /> : null}
      {output.truncated ? <OutputBlock label="" text={t('run.truncated')} /> : null}
      {output.matchesExpected !== undefined && !output.syntax ? (
        <div className="ca-run-output__label" style={{ paddingBottom: 8 }}>
          <span className={output.matchesExpected ? 'ca-accent' : 'ca-warning'}>{output.matchesExpected ? t('lesson.matches') : t('lesson.differs')}</span>
        </div>
      ) : null}
    </>
  );
}

function CodeBlockView({ lessonId, block }: { lessonId: string; block: Extract<LessonBlockView, { type: 'code' }> }) {
  const { t } = useT();
  const target = `lesson:${lessonId}#${block.id}`;
  const output = useStore((s) => s.runOutputs[target]);
  const running = useStore((s) => s.running === target);
  return (
    <CodeBlock
      code={block.code}
      language={block.language}
      lineNumbers
      actions={
        block.runnable ? (
          <Button size="sm" variant="primary" icon="play" loading={running} onClick={() => send({ type: 'code.run', target: { kind: 'lesson', lessonId, blockId: block.id } })}>
            {t('lesson.run')}
          </Button>
        ) : null
      }
      footer={
        output ? (
          <RunOutput output={output} />
        ) : block.expectedOutput !== undefined ? (
          <OutputBlock label={t('lesson.expected')} text={block.expectedOutput} />
        ) : null
      }
    />
  );
}

export function OptionList({
  options,
  multi,
  selected,
  onToggle,
  correct,
  wrong,
  disabled,
  name,
}: {
  options: string[];
  multi: boolean;
  selected: number[];
  onToggle: (i: number) => void;
  correct?: number[];
  wrong?: number[];
  disabled?: boolean;
  name: string;
}) {
  return (
    <div className="ca-check__options" role={multi ? 'group' : 'radiogroup'} aria-label={name}>
      {options.map((opt, i) => {
        const isCorrect = correct?.includes(i);
        const isWrong = wrong?.includes(i);
        return (
          <button
            key={i}
            type="button"
            role={multi ? 'checkbox' : 'radio'}
            aria-checked={selected.includes(i)}
            className={`ca-option ${isCorrect ? 'ca-option--correct' : ''} ${isWrong ? 'ca-option--wrong' : ''}`}
            onClick={() => onToggle(i)}
            disabled={disabled}
          >
            <span className="ca-option__key">{isCorrect ? '✓' : isWrong ? '✗' : String.fromCharCode(65 + i)}</span>
            <span className="ca-grow">
              <Markdown text={opt} />
            </span>
          </button>
        );
      })}
    </div>
  );
}

function CheckView({ lessonId, block, solved }: { lessonId: string; block: LessonCheckView; solved?: { explanation?: string; answer?: number[] } }) {
  const { t } = useT();
  const [selected, setSelected] = useState<number[]>([]);
  const result = useStore((s) => s.checkResults[`${lessonId}#${block.id}`]);
  const done = !!solved || result?.correct;
  const toggle = (i: number) => setSelected((s) => (block.multi ? (s.includes(i) ? s.filter((x) => x !== i) : [...s, i]) : [i]));
  const wrong = result && !result.correct ? selected.filter((i) => !(result.correctAnswer ?? []).includes(i)) : [];
  return (
    <section className="ca-check" aria-label={t('lesson.check')}>
      <div className="ca-spread">
        <span className="ca-kicker">{t('lesson.check')}</span>
        {done ? <Tag tone="accent" icon="check">{t('lesson.correct')}</Tag> : null}
      </div>
      <div style={{ marginTop: 'var(--ca-s-2)', fontWeight: 650 }}>
        <Markdown text={block.prompt} />
      </div>
      {block.multi ? <div className="ca-muted" style={{ fontSize: 'var(--ca-fs-sm)' }}>{t('lesson.multi')}</div> : null}
      <OptionList
        name={block.prompt}
        options={block.options}
        multi={block.multi}
        selected={selected}
        onToggle={toggle}
        {...(result?.correctAnswer ? { correct: result.correctAnswer } : solved?.answer ? { correct: solved.answer } : {})}
        wrong={wrong}
        disabled={done}
      />
      {result ? (
        <div className={`ca-feedback ${result.correct ? '' : 'ca-feedback--wrong'}`} role="status">
          <strong>{result.correct ? t('lesson.correct') : t('lesson.wrong')}</strong>
          <Markdown text={result.explanation} />
        </div>
      ) : solved?.explanation ? (
        <div className="ca-feedback">
          <Markdown text={solved.explanation} />
        </div>
      ) : null}
      {!done ? (
        <Button variant="primary" size="sm" disabled={selected.length === 0} onClick={() => send({ type: 'lesson.check', lessonId, checkId: block.id, answer: selected })}>
          {t('lesson.submit')}
        </Button>
      ) : null}
    </section>
  );
}

export function LessonView({ lessonId }: { lessonId: string }) {
  const { t } = useT();
  const lesson: Lesson | undefined = useStore((s) => s.lessons[lessonId]);
  const checkResults = useStore((s) => s.checkResults);

  useEffect(() => {
    send({ type: 'lesson.get', lessonId });
  }, [lessonId]);

  if (!lesson) return <div className="ca-loading" style={{ minHeight: 200 }}>{t('common.loading')}</div>;
  const checks = lesson.blocks.filter((b): b is LessonCheckView => b.type === 'check');
  const open = checks.filter((c) => !lesson.progress.checks[c.id]?.correct && !checkResults[`${lesson.id}#${c.id}`]?.correct);

  return (
    <article className="ca-reading">
      <Button variant="ghost" size="sm" icon="chevron-left" className="ca-back" onClick={() => navigate('path')}>
        {t('lesson.toPath')}
      </Button>
      <header className="ca-mission__head">
        <span className="ca-mission__label">
          {t('lesson.kicker')} · {lesson.moduleTitle} · {t('common.minutes', { n: lesson.minutes })}
        </span>
        <h1 className="ca-mission__title">{lesson.title}</h1>
        <p className="ca-muted" style={{ margin: 0 }}>
          {lesson.summary}
        </p>
      </header>
      <div className="ca-lesson-blocks">
        {lesson.blocks.map((block) => {
          switch (block.type) {
            case 'markdown':
              return <Markdown key={block.id} text={block.text} />;
            case 'code':
              return <CodeBlockView key={block.id} lessonId={lesson.id} block={block} />;
            case 'callout':
              return (
                <div key={block.id} className={`ca-callout ca-callout--${block.variant}`}>
                  <span className={`ca-callout__label ${block.variant === 'nexus' ? 'ca-accent-2' : block.variant === 'warning' ? 'ca-warning' : block.variant === 'tip' ? 'ca-accent' : 'ca-accent-3'}`}>
                    {t(`callout.${block.variant}`)}
                  </span>
                  <Markdown text={block.text} />
                </div>
              );
            case 'check':
              return <CheckView key={block.id} lessonId={lesson.id} block={block} {...(lesson.progress.checks[block.id]?.correct ? { solved: lesson.progress.checks[block.id]! } : {})} />;
          }
        })}
      </div>
      <Card className="ca-enter" variant={lesson.progress.completed ? 'hero' : undefined}>
        {lesson.progress.completed ? (
          <div className="ca-spread" style={{ flexWrap: 'wrap' }}>
            <div className="ca-row">
              <Icon name="check" className="ca-accent" size={22} />
              <strong>{t('lesson.completed')}</strong>
            </div>
            {lesson.next ? (
              <Button variant="primary" icon="chevron-right" onClick={() => openItem(lesson.next!)}>
                {t('lesson.next', { title: lesson.next.title })}
              </Button>
            ) : (
              <Button onClick={() => navigate('path')}>{t('lesson.toPath')}</Button>
            )}
          </div>
        ) : (
          <div className="ca-spread" style={{ flexWrap: 'wrap' }}>
            <span className="ca-muted">{open.length ? t('lesson.checksOpen', { n: open.length }) : ''}</span>
            <Button variant="primary" icon="check" disabled={open.length > 0} onClick={() => send({ type: 'lesson.complete', lessonId: lesson.id })}>
              {t('lesson.complete')}
            </Button>
          </div>
        )}
      </Card>
    </article>
  );
}

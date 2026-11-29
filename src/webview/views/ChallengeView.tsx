/** Mission view: code missions (incl. boss & project), predict-the-output and quizzes. */
import { useEffect, useMemo, useState } from 'react';
import { LANGUAGE_INFO } from '../../core/content/languages';
import type { AppState, ChallengeView as Challenge, TestResultView, TestRunView } from '../../shared/viewModels';
import { send } from '../bridge';
import { Button, Card, CodeBlock, Difficulty, Modal, OutputBlock, ProgressBar, SectionTitle, Tag } from '../design/components';
import { Icon } from '../design/icons';
import { formatDuration, useT } from '../i18n';
import { Markdown } from '../markdown';
import { navigate, useStore } from '../store';
import { ItemCard, TypeTag } from './common';
import { OptionList, RunOutput } from './LessonView';
import { Evidence, ReviewFindings, ReviewPanel } from './ReviewPanel';
import { TrialBanner, TrialCard, TrialResultNote } from './Trial';

// ------------------------------------------------------------------ results

function TestRow({ test }: { test: TestResultView }) {
  const { t } = useT();
  const failing = test.status !== 'passed' && test.status !== 'not-run' && test.status !== 'locked';
  const [open, setOpen] = useState(failing);
  useEffect(() => setOpen(failing), [failing, test.status]);
  const hasDetail = !!(test.call || test.message || test.error || test.stdout || test.hint || test.expected);
  return (
    <div className="ca-test">
      <button type="button" className="ca-test__row" onClick={() => setOpen((o) => !o)} aria-expanded={hasDetail ? open : undefined} disabled={!hasDetail}>
        <span className="ca-test__status" data-status={test.status}>
          {test.status === 'passed' ? '✓ ' : failing ? '✗ ' : ''}
          {t(`test.${test.status}`)}
        </span>
        <span className="ca-grow">{test.name}</span>
        {test.hidden ? <Tag icon="lock">{t('test.hiddenLabel')}</Tag> : null}
        {test.durationMs !== undefined ? <span className="ca-mono ca-faint" style={{ fontSize: 'var(--ca-fs-xs)' }}>{Math.round(test.durationMs)}ms</span> : null}
      </button>
      {open && hasDetail ? (
        <div className="ca-test__detail">
          {test.message ? <div className={failing ? 'ca-danger' : 'ca-muted'}>{test.message}</div> : null}
          {test.call || test.expected || test.actual ? (
            <dl className="ca-diff-grid">
              {test.call ? (
                <>
                  <dt>{t('test.call')}</dt>
                  <dd>{test.call}</dd>
                </>
              ) : null}
              {test.expected !== undefined ? (
                <>
                  <dt>{t('test.expected')}</dt>
                  <dd className="ca-accent">{test.expected}</dd>
                </>
              ) : null}
              {test.actual !== undefined ? (
                <>
                  <dt>{t('test.actual')}</dt>
                  <dd className={test.status === 'passed' ? '' : 'ca-danger'}>{test.actual}</dd>
                </>
              ) : null}
              {test.stdout ? (
                <>
                  <dt>{t('test.output')}</dt>
                  <dd className="ca-muted">{test.stdout}</dd>
                </>
              ) : null}
            </dl>
          ) : null}
          {test.error ? (
            <div className="ca-terminal">
              <pre className="ca-wrap ca-danger">{test.error.traceback}</pre>
            </div>
          ) : null}
          {test.hint ? (
            <div className="ca-hint">
              <span className="ca-hint__tier">{t('ch.hints')}</span>
              <div>{test.hint}</div>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function Results({ result }: { result: TestRunView }) {
  const { t } = useT();
  return (
    <div className="ca-stack" aria-live="polite">
      {result.trial ? <TrialResultNote trial={result.trial} /> : null}
      <div className="ca-result-summary" data-status={result.status}>
        <span className="ca-result-summary__big">{result.status === 'unavailable' ? '!' : `${result.passed}/${result.total}`}</span>
        <div className="ca-grow">
          <div className="ca-mono" style={{ fontWeight: 700, letterSpacing: '0.08em' }}>
            {t(`ch.status.${result.status}`)}
          </div>
          <div className="ca-muted" style={{ fontSize: 'var(--ca-fs-sm)' }}>
            {result.message ?? (result.status !== 'unavailable' ? `${t('ch.passedOf', { passed: result.passed, total: result.total })} · ${Math.round(result.durationMs)} ms` : '')}
          </div>
        </div>
      </div>
      {result.syntax ? (
        <div className="ca-terminal">
          <pre className="ca-wrap ca-danger">
            {t('ch.syntaxAt', { line: result.syntax.line ?? '?', message: `${result.syntax.type}: ${result.syntax.message}` })}
            {result.syntax.text ? `\n    ${result.syntax.text}` : ''}
            {result.syntax.column ? `\n    ${' '.repeat(Math.max(0, result.syntax.column - 1))}^` : ''}
          </pre>
        </div>
      ) : null}
      {result.tests.length ? (
        <div className="ca-test-list">
          {result.tests.map((test) => (
            <TestRow key={test.id} test={test} />
          ))}
        </div>
      ) : null}
      {result.quality.length ? (
        <div>
          <div className="ca-label">{t('ch.quality')}</div>
          {result.quality.map((q, i) => (
            <div key={i} className="ca-row" style={{ padding: '3px 0', fontSize: 'var(--ca-fs-md)' }}>
              <span className={q.passed ? 'ca-accent' : 'ca-danger'}>{q.passed ? '✓' : '✗'}</span>
              <span>
                <Markdown text={q.message + (q.line && !q.passed ? ` (line ${q.line})` : '')} />
              </span>
            </div>
          ))}
        </div>
      ) : null}
      {result.bonuses.length ? (
        <div>
          <div className="ca-label">{t('ch.bonus')}</div>
          {result.bonuses.map((b) => (
            <div key={b.id} className="ca-row" style={{ padding: '3px 0', fontSize: 'var(--ca-fs-md)' }}>
              <span className={b.passed ? 'ca-accent-2' : 'ca-faint'}>{b.passed ? '★' : '☆'}</span>
              <span className="ca-grow">{b.title}</span>
              <span className="ca-mono ca-muted">+{b.xp} XP</span>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

// ------------------------------------------------------------------ boss visuals

function BossCore({ defeated }: { defeated: boolean }) {
  return (
    <svg className="ca-boss-core" viewBox="0 0 180 180" data-defeated={defeated} aria-hidden>
      <circle className="ca-boss-core__ring ca-boss-core__ring--c" cx="90" cy="90" r="84" />
      <circle className="ca-boss-core__ring ca-boss-core__ring--a" cx="90" cy="90" r="70" />
      <circle className="ca-boss-core__ring ca-boss-core__ring--b" cx="90" cy="90" r="56" />
      <polygon className="ca-boss-core__heart" points="90,52 123,71 123,109 90,128 57,109 57,71" strokeWidth="2" />
      <path d="M78 84h.01M102 84h.01M80 102h20" stroke="currentColor" strokeWidth="4" strokeLinecap="round" className={defeated ? 'ca-accent' : 'ca-danger'} />
    </svg>
  );
}

function Stages({ challenge, result }: { challenge: Challenge; result?: TestRunView }) {
  const { t } = useT();
  const stages = result?.stages.length ? result.stages : challenge.stages;
  return (
    <div className="ca-stage-track">
      {stages.map((s, i) => {
        const cleared = s.cleared || challenge.progress.stagesCleared.includes(s.id);
        return (
          <div key={s.id} className="ca-stage" data-cleared={cleared} data-locked={s.locked}>
            <div className="ca-spread">
              <span className="ca-mono ca-muted" style={{ fontSize: 'var(--ca-fs-xs)' }}>
                {String(i + 1).padStart(2, '0')}
              </span>
              {cleared ? <Tag tone="accent" icon="check">{t('ch.stage.cleared')}</Tag> : s.locked ? <Tag icon="lock">{t('ch.stage.locked')}</Tag> : null}
            </div>
            <div style={{ fontWeight: 700, margin: '4px 0' }}>{s.title}</div>
            <div className="ca-muted" style={{ fontSize: 'var(--ca-fs-sm)' }}>
              <Markdown text={s.briefing} />
            </div>
            {result && !s.locked ? (
              <div className="ca-mono ca-muted" style={{ fontSize: 'var(--ca-fs-xs)' }}>
                {t('ch.stage.progress', { passed: s.passed, total: s.total })}
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

// ------------------------------------------------------------------ main

export function ChallengeView({ challengeId, app }: { challengeId: string; app: AppState }) {
  const { t } = useT();
  const challenge = useStore((s) => s.challenges[challengeId]);
  const liveResult = useStore((s) => s.testResults[challengeId]);

  useEffect(() => {
    send({ type: 'challenge.get', challengeId });
  }, [challengeId]);

  const summary = useMemo(() => app.packs.flatMap((p) => p.modules.flatMap((m) => m.items)).find((i) => i.id === challengeId), [app, challengeId]);

  if (!challenge) return <div className="ca-loading" style={{ minHeight: 200 }}>{t('common.loading')}</div>;
  const result = liveResult ?? challenge.lastResult;
  const isReview = challenge.type === 'code-review' || challenge.type === 'debug-detective';
  const isCode = challenge.type !== 'predict-output' && challenge.type !== 'quiz' && !isReview;
  const isBoss = challenge.type === 'boss';

  return (
    <div>
      <Button variant="ghost" size="sm" icon="chevron-left" className="ca-back" onClick={() => navigate('path')}>
        {t('lesson.toPath')}
      </Button>
      {isBoss ? <BossHeader challenge={challenge} result={result} /> : <MissionHeader challenge={challenge} />}
      <TrialBanner challenge={challenge} />
      {summary?.status === 'locked' ? (
        <div className="ca-banner ca-banner--warning">
          <Icon name="lock" />
          <span>{t('ch.lockedWarn')}</span>
        </div>
      ) : null}
      <div className="ca-mission">
        <div className="ca-stack-lg">
          <Briefing challenge={challenge} storyMode={app.preferences.storyMode} />
          {isReview ? <Evidence challenge={challenge} /> : null}
          {challenge.stages.length && !isBoss ? (
            <section>
              <SectionTitle>{t('ch.project.milestones')}</SectionTitle>
              <Stages challenge={challenge} {...(result ? { result } : {})} />
            </section>
          ) : null}
          {isCode ? <TestPlan challenge={challenge} /> : null}
          <Hints challenge={challenge} />
          {isReview ? <ReviewFindings challenge={challenge} /> : null}
          {challenge.solution !== undefined || challenge.explanation ? <Solution challenge={challenge} /> : null}
          {challenge.progress.solved && !challenge.trials?.active ? <AfterSolve challenge={challenge} /> : null}
        </div>
        <div className={isReview ? 'ca-stack' : 'ca-sticky ca-stack'}>
          {isCode ? <CodeActions challenge={challenge} result={result} app={app} /> : null}
          {isCode ? <TrialCard challenge={challenge} /> : null}
          {challenge.type === 'predict-output' ? <PredictPanel challenge={challenge} /> : null}
          {challenge.type === 'quiz' ? <QuizPanel challenge={challenge} /> : null}
          {isReview && challenge.review ? <ReviewPanel challenge={challenge} /> : null}
        </div>
      </div>
    </div>
  );
}

function MissionHeader({ challenge }: { challenge: Challenge }) {
  const { t } = useT();
  return (
    <header className="ca-mission__head">
      <span className="ca-mission__label">
        {challenge.operation ? <span className="ca-accent-2">{t('op.step', { codename: challenge.operation.codename, step: challenge.operation.step, steps: challenge.operation.steps })} · </span> : null}
        {t('ch.kicker')} · {challenge.moduleTitle}
      </span>
      <h1 className="ca-mission__title">
        <span className="ca-accent">MISSION:</span> {challenge.title.toUpperCase()}
      </h1>
      <div className="ca-row-wrap">
        <TypeTag type={challenge.type} />
        <Difficulty level={challenge.difficulty} label={t('common.difficulty', { n: challenge.difficulty })} />
        <Tag>{t('common.minutes', { n: challenge.minutes })}</Tag>
        <Tag tone="accent">{t('ch.xp', { base: challenge.xp.base, solo: challenge.xp.solo })}</Tag>
        {challenge.tier ? (
          <Tag tone="accent-2" icon="blueprint">
            {t(`tier.${challenge.tier}`)}
          </Tag>
        ) : null}
        {challenge.isDaily ? <Tag tone="accent-3">{t('ch.daily')}</Tag> : null}
        {challenge.progress.solved ? <Tag tone="accent" icon="check">{t('ch.solved')}</Tag> : null}
        {challenge.progress.solo ? <Tag tone="accent-2" icon="star">{t('ch.solvedSolo')}</Tag> : null}
      </div>
    </header>
  );
}

function BossHeader({ challenge, result }: { challenge: Challenge; result?: TestRunView }) {
  const { t } = useT();
  const max = challenge.boss?.hp ?? 1000;
  const remaining = challenge.progress.solved ? 0 : result?.hp?.remaining ?? challenge.progress.lastHp ?? max;
  return (
    <Card variant="boss" className="ca-enter" as="header">
      <div className="ca-boss-hero">
        <BossCore defeated={challenge.progress.solved} />
        <div className="ca-stack">
          <span className="ca-mission__label">
            {t('type.boss')} · {challenge.moduleTitle}
          </span>
          <h1 className="ca-boss-name">{challenge.progress.solved ? t('ch.boss.defeated') : `BOSS: ${challenge.boss?.name ?? challenge.title}`}</h1>
          <div>
            <div className="ca-boss-hp">
              <span>{t('ch.boss.hp')}</span>
              <span className="ca-tabular">
                {remaining} / {max}
              </span>
            </div>
            <ProgressBar value={remaining} max={max} variant="hp" label={`${t('ch.boss.hp')} ${remaining}/${max}`} />
          </div>
          <div className="ca-row-wrap">
            <Difficulty level={challenge.difficulty} label={t('common.difficulty', { n: challenge.difficulty })} />
            <Tag>{t('common.minutes', { n: challenge.minutes })}</Tag>
            <Tag tone="danger">{t('ch.xp', { base: challenge.xp.base, solo: challenge.xp.solo })}</Tag>
          </div>
        </div>
      </div>
      <div style={{ marginTop: 'var(--ca-s-5)' }}>
        <SectionTitle>{t('ch.boss.stages')}</SectionTitle>
        <Stages challenge={challenge} {...(result ? { result } : {})} />
      </div>
    </Card>
  );
}

function Briefing({ challenge, storyMode }: { challenge: Challenge; storyMode: boolean }) {
  const { t } = useT();
  return (
    <section className="ca-stack">
      {storyMode && challenge.story ? (
        <div className="ca-story">
          <div className="ca-label ca-accent-2">{t('ch.story')}</div>
          <Markdown text={challenge.story} />
        </div>
      ) : null}
      {challenge.tier ? (
        <div className="ca-banner" style={{ marginBottom: 0 }}>
          <span className="ca-label" style={{ margin: 0, whiteSpace: 'nowrap' }}>
            {t('tier.label')}
          </span>
          <span>
            <strong>{t(`tier.${challenge.tier}`)}</strong> — {t(`tier.${challenge.tier}.desc`)}
          </span>
        </div>
      ) : null}
      <div className="ca-objective">
        <span className="ca-label" style={{ margin: 0 }}>
          {t('ch.objective')}
        </span>
        <span>{challenge.objective}</span>
      </div>
      <div>
        <SectionTitle>{t('ch.briefing')}</SectionTitle>
        <Markdown text={challenge.briefing} />
      </div>
      {challenge.examples.length ? (
        <div>
          <SectionTitle>{t('ch.examples')}</SectionTitle>
          <CodeBlock
            code={challenge.examples.map((e) => `${LANGUAGE_INFO[challenge.language].replPrompt}${e.call}\n${e.result}`).join('\n')}
            language={challenge.language}
            title={`${LANGUAGE_INFO[challenge.language].title} REPL`}
          />
        </div>
      ) : null}
    </section>
  );
}

function TestPlan({ challenge }: { challenge: Challenge }) {
  const { t } = useT();
  const visible = challenge.tests.filter((x) => !x.hidden);
  const hidden = challenge.tests.length - visible.length;
  return (
    <section>
      <SectionTitle extra={`${challenge.tests.length}`}>{t('ch.tests')}</SectionTitle>
      {challenge.mutation ? (
        <p className="ca-muted" style={{ marginTop: 0, fontSize: 'var(--ca-fs-sm)' }}>
          {t('tw.plan', { n: challenge.mutation.mutants })}
        </p>
      ) : null}
      <div className="ca-test-list">
        {visible.map((test) => (
          <div key={test.id} className="ca-test" style={{ padding: '6px 0' }}>
            <div style={{ fontSize: 'var(--ca-fs-md)' }}>{test.name}</div>
            {test.preview ? <code className="ca-mono ca-muted" style={{ fontSize: 'var(--ca-fs-sm)', wordBreak: 'break-word' }}>{test.preview}</code> : null}
          </div>
        ))}
      </div>
      {hidden ? <p className="ca-muted" style={{ marginTop: 'var(--ca-s-2)', fontSize: 'var(--ca-fs-sm)' }}>{t('ch.hiddenCount', { n: hidden })}</p> : null}
      {challenge.quality.length ? (
        <div style={{ marginTop: 'var(--ca-s-3)' }}>
          <div className="ca-label">{t('ch.quality')}</div>
          {challenge.quality.map((q, i) => (
            <div key={i} className="ca-row" style={{ fontSize: 'var(--ca-fs-md)' }}>
              <Icon name="shield" size={14} className="ca-accent-3" />
              <Markdown text={q.text} />
            </div>
          ))}
        </div>
      ) : null}
      {challenge.bonus.length ? (
        <div style={{ marginTop: 'var(--ca-s-3)' }}>
          <div className="ca-label">{t('ch.bonus')}</div>
          {challenge.bonus.map((b) => (
            <div key={b.id} className="ca-row" style={{ fontSize: 'var(--ca-fs-md)' }}>
              <span className={b.achieved ? 'ca-accent-2' : 'ca-faint'}>{b.achieved ? '★' : '☆'}</span>
              <span className="ca-grow">{b.title}</span>
              <span className="ca-mono ca-muted">+{b.xp} XP</span>
            </div>
          ))}
        </div>
      ) : null}
    </section>
  );
}

function Hints({ challenge }: { challenge: Challenge }) {
  const { t } = useT();
  const [confirmReveal, setConfirmReveal] = useState(false);
  const remaining = challenge.hints.total - challenge.hints.revealed.length;
  if (challenge.hints.total === 0 && !challenge.canReveal) return null;
  return (
    <section>
      <SectionTitle extra={challenge.hints.total ? `${challenge.hints.revealed.length}/${challenge.hints.total}` : undefined}>{t('ch.hints')}</SectionTitle>
      <div className="ca-hints">
        {challenge.hints.revealed.map((h, i) => (
          <div key={i} className="ca-hint">
            <span className="ca-hint__tier">
              {i + 1} · {t(`ch.hintTier.${i + 1}`)}
            </span>
            <Markdown text={h} />
          </div>
        ))}
      </div>
      <div className="ca-row-wrap" style={{ marginTop: 'var(--ca-s-3)' }}>
        {!challenge.progress.solved && remaining > 0 ? (
          <Button size="sm" icon="hint" onClick={() => send({ type: 'challenge.hint', challengeId: challenge.id })}>
            {t('ch.getHint', { n: remaining })}
          </Button>
        ) : challenge.hints.total ? (
          <span className="ca-muted" style={{ fontSize: 'var(--ca-fs-sm)' }}>
            {t('ch.noHints')}
          </span>
        ) : null}
        {!challenge.progress.solved && !challenge.progress.revealed ? (
          <Button size="sm" variant="ghost" icon="eye" disabled={!challenge.canReveal} title={challenge.canReveal ? undefined : t('ch.revealNeedsTry')} onClick={() => setConfirmReveal(true)}>
            {t('ch.reveal')}
          </Button>
        ) : null}
      </div>
      {!challenge.progress.solved ? <p className="ca-faint" style={{ fontSize: 'var(--ca-fs-sm)', marginTop: 'var(--ca-s-2)' }}>{t('ch.hintCost')}</p> : null}
      {confirmReveal ? (
        <Modal
          title={t('ch.revealConfirm.title')}
          onClose={() => setConfirmReveal(false)}
          actions={
            <>
              <Button variant="ghost" onClick={() => setConfirmReveal(false)}>
                {t('common.cancel')}
              </Button>
              <Button
                variant="danger"
                icon="eye"
                onClick={() => {
                  setConfirmReveal(false);
                  send({ type: 'challenge.reveal', challengeId: challenge.id });
                }}
              >
                {t('ch.reveal')}
              </Button>
            </>
          }
        >
          <p>{t('ch.revealConfirm.text')}</p>
        </Modal>
      ) : null}
    </section>
  );
}

function Solution({ challenge }: { challenge: Challenge }) {
  const { t } = useT();
  const isPredict = challenge.type === 'predict-output';
  return (
    <section className="ca-stack">
      {challenge.solution !== undefined ? (
        <div>
          <SectionTitle>{isPredict ? t('ch.expectedOutput') : t('ch.solution')}</SectionTitle>
          <CodeBlock code={challenge.solution} language={isPredict ? 'output' : challenge.language} lineNumbers={!isPredict} />
          {!isPredict && !challenge.review ? <p className="ca-muted" style={{ fontSize: 'var(--ca-fs-sm)', marginTop: 'var(--ca-s-2)' }}>{t('ch.altNote')}</p> : null}
        </div>
      ) : null}
      {challenge.explanation ? (
        <div>
          <SectionTitle>{t('ch.explanation')}</SectionTitle>
          <Markdown text={challenge.explanation} />
        </div>
      ) : null}
    </section>
  );
}

function AfterSolve({ challenge }: { challenge: Challenge }) {
  const { t } = useT();
  return (
    <div className="ca-grid">
      {challenge.followUp.length ? (
        <Card className="ca-col-6" variant="hero">
          <SectionTitle>{t('ch.oneMore')}</SectionTitle>
          <div className="ca-stack">
            {challenge.followUp.map((f) => (
              <ItemCard key={f.id} item={f} />
            ))}
          </div>
        </Card>
      ) : null}
      <Card className={challenge.followUp.length ? 'ca-col-6' : 'ca-col-12'}>
        <SectionTitle>{t('ch.stopTitle')}</SectionTitle>
        <p className="ca-muted">{t('ch.stopText')}</p>
        <Button variant="ghost" icon="home" onClick={() => navigate('home')}>
          {t('nav.home')}
        </Button>
      </Card>
    </div>
  );
}

function CodeActions({ challenge, result, app }: { challenge: Challenge; result?: TestRunView; app: AppState }) {
  const { t } = useT();
  const busy = useStore((s) => s.busy);
  const running = useStore((s) => s.running);
  const output = useStore((s) => s.runOutputs[`challenge:${challenge.id}`]);
  const [stdin, setStdin] = useState('');
  const [showStdin, setShowStdin] = useState(false);
  const runtime = app.runtimes.find((r) => r.language === challenge.language) ?? app.runtime;
  const canRun = app.trusted && runtime.status !== 'missing';
  const isRunning = busy.busy && running === `challenge:${challenge.id}`;
  return (
    <>
      <Card>
        <SectionTitle>{t('ch.file')}</SectionTitle>
        <div className="ca-mono ca-muted" style={{ fontSize: 'var(--ca-fs-xs)', wordBreak: 'break-all', marginBottom: 'var(--ca-s-3)' }}>
          {challenge.filePath}
        </div>
        {challenge.files ? (
          <div className="ca-stack" style={{ gap: 4, marginBottom: 'var(--ca-s-3)' }}>
            <div className="ca-label" style={{ margin: 0 }}>
              {t('ch.files', { n: challenge.files.length })}
            </div>
            <div className="ca-row-wrap">
              {challenge.files.map((name) => (
                <button
                  key={name}
                  type="button"
                  className="ca-tag ca-mono"
                  style={{ textTransform: 'none', letterSpacing: 0 }}
                  onClick={() => send({ type: 'challenge.openFile', challengeId: challenge.id, name })}
                >
                  {name}
                </button>
              ))}
            </div>
          </div>
        ) : null}
        {challenge.mutation ? (
          <p className="ca-muted" style={{ marginTop: 0, fontSize: 'var(--ca-fs-sm)' }}>
            {t('tw.subject', { file: challenge.mutation.fileName })}
          </p>
        ) : null}
        <div className="ca-row-wrap">
          <Button variant="primary" icon="play" loading={isRunning} disabled={busy.busy || !canRun} onClick={() => send({ type: 'challenge.runTests', challengeId: challenge.id })}>
            {t('ch.runTests')}
          </Button>
          <Button icon="code" onClick={() => send({ type: 'challenge.open', challengeId: challenge.id })}>
            {t('ch.open')}
          </Button>
          <Button variant="ghost" icon="terminal" disabled={busy.busy || !canRun} onClick={() => setShowStdin((v) => !v)}>
            {t('ch.runProgram')}
          </Button>
          {busy.busy ? (
            <Button variant="danger" size="sm" icon="stop" onClick={() => send({ type: 'run.cancel' })}>
              {t('ch.cancel')}
            </Button>
          ) : null}
        </div>
        {showStdin ? (
          <div className="ca-stack" style={{ marginTop: 'var(--ca-s-3)' }}>
            <label className="ca-label" htmlFor="stdin" style={{ margin: 0 }}>
              {t('ch.stdin')}
            </label>
            <textarea id="stdin" className="ca-textarea" value={stdin} onChange={(e) => setStdin(e.target.value)} rows={3} />
            <Button size="sm" icon="play" disabled={busy.busy} onClick={() => send({ type: 'code.run', target: { kind: 'challenge', challengeId: challenge.id, stdin } })}>
              {t('ch.runProgram')}
            </Button>
          </div>
        ) : null}
        {output ? (
          <div className="ca-terminal" style={{ marginTop: 'var(--ca-s-3)' }}>
            <RunOutput output={output} />
          </div>
        ) : null}
      </Card>
      <Card>
        <SectionTitle>{t('ch.results')}</SectionTitle>
        {result ? <Results result={result} /> : <p className="ca-muted">{t('ch.noRunYet')}</p>}
        {challenge.progress.runs > 0 ? (
          <div style={{ marginTop: 'var(--ca-s-4)' }}>
            <Button size="sm" variant="ghost" icon="sync" onClick={() => send({ type: 'challenge.reset', challengeId: challenge.id })}>
              {t('ch.reset')}
            </Button>
          </div>
        ) : null}
      </Card>
      {challenge.type === 'boss' && challenge.progress.solved ? <BossAnalysis challenge={challenge} app={app} /> : null}
      {challenge.type === 'project' && challenge.progress.solved ? (
        <Card variant="hero">
          <SectionTitle>{t('ch.project.export')}</SectionTitle>
          <p className="ca-muted">{t('ch.project.exportDesc')}</p>
          <Button variant="primary" icon="download" onClick={() => send({ type: 'project.export', challengeId: challenge.id })}>
            {t('ch.project.export')}
          </Button>
        </Card>
      ) : null}
    </>
  );
}

function BossAnalysis({ challenge, app }: { challenge: Challenge; app: AppState }) {
  const { t } = useT();
  const nodes = app.trees.flatMap((tr) => tr.nodes);
  return (
    <Card variant="hero">
      <SectionTitle>{t('ch.boss.analysis')}</SectionTitle>
      <div className="ca-stat-grid" style={{ marginBottom: 'var(--ca-s-4)' }}>
        <div className="ca-stat">
          <span className="ca-stat__value">{challenge.progress.runs}</span>
          <span className="ca-stat__label">{t('ch.boss.runs')}</span>
        </div>
        <div className="ca-stat">
          <span className="ca-stat__value">{challenge.progress.hintsUsed}</span>
          <span className="ca-stat__label">{t('ch.boss.hints')}</span>
        </div>
        <div className="ca-stat">
          <span className="ca-stat__value">{challenge.progress.defeatMs !== undefined ? formatDuration(challenge.progress.defeatMs) : '—'}</span>
          <span className="ca-stat__label">{t('ch.boss.time')}</span>
        </div>
      </div>
      <div className="ca-label">{t('ch.boss.skills')}</div>
      {challenge.skills.map((id) => {
        const node = nodes.find((n) => n.id === id);
        return (
          <div key={id} className="ca-spread" style={{ padding: '4px 0' }}>
            <span>{node?.title ?? id}</span>
            <Tag tone={node && node.competence >= 4 ? 'accent' : undefined}>{t(`competence.${node?.competence ?? 0}`)}</Tag>
          </div>
        );
      })}
    </Card>
  );
}

function PredictPanel({ challenge }: { challenge: Challenge }) {
  const { t } = useT();
  const [answer, setAnswer] = useState('');
  const result = useStore((s) => s.answers[challenge.id]);
  const solved = challenge.progress.solved;
  return (
    <Card>
      <SectionTitle>{t('type.predict-output')}</SectionTitle>
      <CodeBlock code={challenge.predict?.code ?? ''} language={challenge.language} lineNumbers title={`snippet${LANGUAGE_INFO[challenge.language].extension}`} />
      <p style={{ marginTop: 'var(--ca-s-4)' }}>{t('ch.predict.prompt')}</p>
      <textarea
        className="ca-textarea"
        rows={5}
        value={answer}
        onChange={(e) => setAnswer(e.target.value)}
        aria-label={t('ch.predict.prompt')}
        disabled={solved}
        spellCheck={false}
        placeholder={solved ? '' : '...'}
      />
      {!solved ? (
        <div style={{ marginTop: 'var(--ca-s-3)' }}>
          <Button variant="primary" icon="bolt" disabled={!answer.trim()} onClick={() => send({ type: 'challenge.predict', challengeId: challenge.id, answer })}>
            {t('ch.predict.submit')}
          </Button>
        </div>
      ) : null}
      {result ? (
        <div className="ca-stack" style={{ marginTop: 'var(--ca-s-4)' }} role="status">
          <div className={`ca-feedback ${result.correct ? '' : 'ca-feedback--wrong'}`}>
            <strong>{result.correct ? t('ch.predict.correct') : t('ch.predict.wrong')}</strong>
          </div>
          {result.actualOutput !== undefined ? (
            <div className="ca-terminal">
              <OutputBlock label={t('ch.predict.actual')} text={result.actualOutput} />
            </div>
          ) : null}
        </div>
      ) : null}
    </Card>
  );
}

function QuizPanel({ challenge }: { challenge: Challenge }) {
  const { t } = useT();
  const [answers, setAnswers] = useState<Record<string, number[]>>({});
  const result = useStore((s) => s.answers[challenge.id]);
  const questions = challenge.quiz?.questions ?? [];
  const solved = challenge.progress.solved;
  const correctCount = result?.perQuestion ? Object.values(result.perQuestion).filter((q) => q.correct).length : 0;
  return (
    <Card>
      <SectionTitle>{t('type.quiz')}</SectionTitle>
      <div className="ca-stack-lg">
        {questions.map((q, index) => {
          const r = result?.perQuestion?.[q.id];
          const selected = answers[q.id] ?? [];
          const wrong = r && !r.correct ? selected.filter((i) => !r.answer.includes(i)) : [];
          return (
            <div key={q.id}>
              <div className="ca-mono ca-muted" style={{ fontSize: 'var(--ca-fs-xs)' }}>
                {index + 1} / {questions.length}
              </div>
              <div style={{ fontWeight: 650 }}>
                <Markdown text={q.prompt} />
              </div>
              {q.code ? <CodeBlock code={q.code} language={challenge.language} /> : null}
              {q.multi ? <div className="ca-muted" style={{ fontSize: 'var(--ca-fs-sm)' }}>{t('lesson.multi')}</div> : null}
              <OptionList
                name={q.prompt}
                options={q.options}
                multi={q.multi}
                selected={selected}
                disabled={solved}
                onToggle={(i) =>
                  setAnswers((a) => ({ ...a, [q.id]: q.multi ? (selected.includes(i) ? selected.filter((x) => x !== i) : [...selected, i]) : [i] }))
                }
                {...(r?.correct ? { correct: r.answer } : {})}
                wrong={wrong}
              />
              {r ? (
                <div className={`ca-feedback ${r.correct ? '' : 'ca-feedback--wrong'}`}>
                  <Markdown text={r.explanation} />
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
      {result ? (
        <p role="status" style={{ marginTop: 'var(--ca-s-4)' }} className={result.correct ? 'ca-accent' : 'ca-warning'}>
          {result.correct ? t('ch.quiz.allCorrect') : t('ch.quiz.some', { n: correctCount, total: questions.length })}
        </p>
      ) : null}
      {!solved ? (
        <Button
          variant="primary"
          icon="check"
          disabled={questions.some((q) => !(answers[q.id]?.length))}
          onClick={() => send({ type: 'challenge.quiz', challengeId: challenge.id, answers })}
        >
          {t('ch.quiz.submit')}
        </Button>
      ) : null}
    </Card>
  );
}

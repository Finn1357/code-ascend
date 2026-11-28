/** Speed Run / Nightmare UI pieces used by the mission view and the modes page. */
import { useEffect, useState } from 'react';
import type { ChallengeView as Challenge, TrialResultView } from '../../shared/viewModels';
import { send } from '../bridge';
import { Button, Card, SectionTitle, Tag } from '../design/components';
import { Icon } from '../design/icons';
import { formatClock, useT } from '../i18n';

function reducedMotion(): boolean {
  return document.documentElement.dataset.motion === 'reduce';
}

/** Live stopwatch. Updates 10×/s, or once per second (without tenths) when motion is reduced. Not announced live. */
export function TrialClock({ startedAt }: { startedAt: string }) {
  const coarse = reducedMotion();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), coarse ? 1000 : 100);
    return () => window.clearInterval(id);
  }, [coarse]);
  return (
    <span className="ca-trial-clock ca-tabular" role="timer" aria-live="off">
      {formatClock(now - Date.parse(startedAt), !coarse)}
    </span>
  );
}

export function TrialBanner({ challenge }: { challenge: Challenge }) {
  const { t } = useT();
  const active = challenge.trials?.active;
  if (!active) return null;
  const best = challenge.trials?.speedrun.bestMs;
  return (
    <div className="ca-trial-banner" data-mode={active.mode} role="region" aria-label={t(`trial.banner.${active.mode}`)}>
      <Icon name={active.mode === 'speedrun' ? 'bolt' : 'skull'} size={22} />
      <div className="ca-grow ca-stack" style={{ gap: 2 }}>
        <div className="ca-row-wrap" style={{ gap: 'var(--ca-s-3)' }}>
          <strong className="ca-mono ca-trial-banner__mode">{t(`trial.banner.${active.mode}`)}</strong>
          {active.mode === 'speedrun' ? <TrialClock startedAt={active.startedAt} /> : null}
          <span className="ca-mono ca-muted" style={{ fontSize: 'var(--ca-fs-xs)' }}>
            {t('trial.runs', { n: active.runs })}
          </span>
          {active.mode === 'speedrun' && best !== undefined ? (
            <span className="ca-mono ca-muted" style={{ fontSize: 'var(--ca-fs-xs)' }}>
              {t('trial.best', { time: formatClock(best) })}
            </span>
          ) : null}
        </div>
        <span className="ca-muted" style={{ fontSize: 'var(--ca-fs-sm)' }}>
          {t(`trial.bannerHint.${active.mode}`)}
        </span>
      </div>
      <Button size="sm" variant="ghost" icon="x" onClick={() => send({ type: 'trial.abandon' })}>
        {t('trial.abandon')}
      </Button>
    </div>
  );
}

/** Offered on solved missions: replay as Speed Run or Nightmare. */
export function TrialCard({ challenge }: { challenge: Challenge }) {
  const { t } = useT();
  const trials = challenge.trials;
  if (!trials || trials.active || !challenge.progress.solved) return null;
  const { speedrun, nightmare } = trials;
  return (
    <Card>
      <SectionTitle>{t('trial.card.title')}</SectionTitle>
      <p className="ca-muted" style={{ marginTop: 0, fontSize: 'var(--ca-fs-sm)' }}>
        {t('trial.card.desc')}
      </p>
      <div className="ca-stack">
        <div className="ca-trial-option">
          <div className="ca-grow">
            <div className="ca-row" style={{ fontWeight: 650 }}>
              <Icon name="bolt" size={16} className="ca-accent-2" />
              {t('modes.speedrun.title')}
            </div>
            <div className="ca-mono ca-muted" style={{ fontSize: 'var(--ca-fs-xs)' }}>
              {speedrun.bestMs !== undefined ? t('trial.best', { time: formatClock(speedrun.bestMs) }) : t('trial.noRecord')} ·{' '}
              {speedrun.xpEarned ? t('trial.xpDone') : t('trial.xpOnce', { xp: speedrun.xp })}
            </div>
          </div>
          <Button size="sm" variant="primary" icon="bolt" disabled={!speedrun.playable} title={speedrun.blocker} onClick={() => send({ type: 'trial.start', mode: 'speedrun', challengeId: challenge.id })}>
            {t('trial.speedrun.start')}
          </Button>
        </div>
        <div className="ca-trial-option">
          <div className="ca-grow">
            <div className="ca-row" style={{ fontWeight: 650 }}>
              <Icon name="skull" size={16} className="ca-danger" />
              {t('modes.nightmare.title')}
              {nightmare.cleared ? (
                <Tag tone="accent" icon="check">
                  {t('modes.cleared')}
                </Tag>
              ) : null}
            </div>
            <div className="ca-mono ca-muted" style={{ fontSize: 'var(--ca-fs-xs)' }}>
              {nightmare.playable
                ? nightmare.cleared && nightmare.bestRuns !== undefined
                  ? t('trial.nightmareCleared', { n: nightmare.bestRuns })
                  : t('trial.xpOnce', { xp: nightmare.xp })
                : nightmare.blocker}
            </div>
          </div>
          <Button size="sm" variant="danger" icon="skull" disabled={!nightmare.playable} title={nightmare.blocker} onClick={() => send({ type: 'trial.start', mode: 'nightmare', challengeId: challenge.id })}>
            {t('trial.nightmare.start')}
          </Button>
        </div>
      </div>
    </Card>
  );
}

/** One-line summary of a finished trial run, shown above the test results. */
export function TrialResultNote({ trial }: { trial: TrialResultView }) {
  const { t } = useT();
  if (!trial.completed) return null;
  let text: string;
  if (trial.mode === 'speedrun') {
    const time = formatClock(trial.elapsedMs ?? 0);
    if (trial.first) text = t('trial.result.speedrunFirst', { time });
    else if (trial.newBest) text = t('trial.result.speedrunRecord', { time, prev: formatClock(trial.previousBestMs ?? 0) });
    else text = t('trial.result.speedrun', { time, best: formatClock(trial.bestMs ?? 0) });
  } else {
    text = trial.first
      ? t('trial.result.nightmareFirst', { n: trial.runs })
      : trial.newBest
        ? t('trial.result.nightmareRecord', { n: trial.runs })
        : t('trial.result.nightmare', { n: trial.runs });
  }
  return (
    <div className="ca-feedback" role="status">
      <Icon name={trial.mode === 'speedrun' ? 'bolt' : 'skull'} size={16} /> <strong>{text}</strong>
    </div>
  );
}

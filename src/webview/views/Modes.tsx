/** Optional special modes: trials (Speed Run, Nightmare), mission collections and planned modes. */
import { useState } from 'react';
import { LANGUAGE_INFO } from '../../core/content/languages';
import type { AppState, ModeEntryView, ModeView } from '../../shared/viewModels';
import { send } from '../bridge';
import { Button, Card, Difficulty, SectionTitle, Tag } from '../design/components';
import { Icon } from '../design/icons';
import { formatClock, useT } from '../i18n';
import { PageHead, StatusTag, TypeTag, openItem } from './common';
import { TrialClock } from './Trial';

export const MODE_ICON: Record<string, string> = {
  speedrun: 'bolt',
  nightmare: 'skull',
  'test-writing': 'flask',
  'code-review': 'eye',
  'debug-detective': 'target',
  legacy: 'broom',
  'broken-system': 'alert',
};

const PREVIEW = 6;

function EntryRow({ mode, entry, app }: { mode: ModeView; entry: ModeEntryView; app: AppState }) {
  const { t } = useT();
  const trial = mode.kind === 'trial';
  const running = app.activeTrial?.challengeId === entry.challengeId && app.activeTrial.mode === mode.id;
  return (
    <div className="ca-mode-entry">
      <button type="button" className="ca-mode-entry__main" onClick={() => openItem({ id: entry.challengeId, kind: 'challenge', type: entry.type })}>
        <span className="ca-mode-entry__title">{entry.title}</span>
        <span className="ca-row-wrap ca-muted" style={{ fontSize: 'var(--ca-fs-xs)' }}>
          <Tag>{LANGUAGE_INFO[entry.language].title}</Tag>
          {trial ? <TypeTag type={entry.type} /> : <StatusTag status={entry.status} />}
          <Difficulty level={entry.difficulty} label={t('common.difficulty', { n: entry.difficulty })} />
          {mode.id === 'speedrun' && entry.bestMs !== undefined ? (
            <span className="ca-mono ca-accent">{t('modes.best', { time: formatClock(entry.bestMs) })}</span>
          ) : null}
          {mode.id === 'nightmare' && entry.cleared ? (
            <Tag tone="accent" icon="check">
              {t('modes.cleared')}
            </Tag>
          ) : null}
        </span>
      </button>
      {trial ? (
        running ? (
          <Tag tone="warning" icon="play">
            {t('modes.running')}
          </Tag>
        ) : (
          <Button size="sm" variant={mode.id === 'nightmare' ? 'danger' : 'primary'} icon={MODE_ICON[mode.id] ?? 'play'} onClick={() => send({ type: 'trial.start', mode: mode.id as 'speedrun' | 'nightmare', challengeId: entry.challengeId })}>
            {t('modes.start')}
          </Button>
        )
      ) : null}
    </div>
  );
}

function ModeCard({ mode, app }: { mode: ModeView; app: AppState }) {
  const { t } = useT();
  const [all, setAll] = useState(false);
  const entries = all ? mode.entries : mode.entries.slice(0, PREVIEW);
  const kindTone = mode.kind === 'trial' ? 'accent-2' : mode.kind === 'planned' ? 'warning' : 'accent-3';
  return (
    <Card as="article" className="ca-col-6" variant={mode.id === 'nightmare' ? 'boss' : undefined}>
      <div className="ca-spread" style={{ alignItems: 'flex-start', marginBottom: 'var(--ca-s-3)' }}>
        <div className="ca-row">
          <span className="ca-mode-icon" aria-hidden>
            <Icon name={MODE_ICON[mode.id] ?? 'node'} size={20} />
          </span>
          <h2 className="ca-mode-title">{t(`modes.${mode.id}.title`)}</h2>
        </div>
        <Tag tone={kindTone}>{t(`modes.kind.${mode.kind}`)}</Tag>
      </div>
      <p className="ca-muted" style={{ marginTop: 0 }}>
        {t(`modes.${mode.id}.desc`)}
      </p>
      {mode.id === 'speedrun' ? <p className="ca-faint ca-mode-rules">{t('modes.speedrun.rules', { xp: mode.xp ?? 0 })}</p> : null}
      {mode.id === 'nightmare' ? <p className="ca-faint ca-mode-rules">{t('modes.nightmare.rules')}</p> : null}
      {mode.kind === 'planned' ? (
        <div className="ca-banner ca-banner--warning" style={{ marginBottom: 0 }}>
          <Icon name="lock" />
          <span>{t('modes.planned')}</span>
        </div>
      ) : entries.length ? (
        <div className="ca-mode-entries">
          {entries.map((entry) => (
            <EntryRow key={entry.challengeId} mode={mode} entry={entry} app={app} />
          ))}
        </div>
      ) : (
        <p className="ca-muted" style={{ fontSize: 'var(--ca-fs-sm)' }}>
          {mode.kind === 'trial' ? t('modes.empty.trial', { n: mode.lockedCount }) : t('modes.empty.collection')}
        </p>
      )}
      <div className="ca-row-wrap" style={{ marginTop: 'var(--ca-s-3)' }}>
        {mode.entries.length > PREVIEW ? (
          <Button size="sm" variant="ghost" onClick={() => setAll((v) => !v)} aria-expanded={all}>
            {all ? t('modes.showLess') : t('modes.showAll', { n: mode.entries.length })}
          </Button>
        ) : null}
        {mode.kind === 'trial' && mode.entries.length && mode.lockedCount ? (
          <span className="ca-faint" style={{ fontSize: 'var(--ca-fs-xs)' }}>
            {t('modes.lockedMore', { n: mode.lockedCount })}
          </span>
        ) : null}
      </div>
    </Card>
  );
}

export function Modes({ app }: { app: AppState }) {
  const { t } = useT();
  const active = app.activeTrial;
  return (
    <div>
      <PageHead kicker={t('modes.kicker')} title={t('modes.title')}>
        <p className="ca-muted" style={{ maxWidth: 520, margin: 0, fontSize: 'var(--ca-fs-sm)' }}>
          {t('modes.subtitle')}
        </p>
      </PageHead>
      {active ? (
        <div className="ca-banner" role="status">
          <Icon name={MODE_ICON[active.mode] ?? 'play'} />
          <div className="ca-grow">
            <div className="ca-mono" style={{ fontWeight: 700 }}>
              {t(`trial.banner.${active.mode}`)} · {t('modes.active', { title: active.title })}
            </div>
            {active.mode === 'speedrun' ? <TrialClock startedAt={active.startedAt} /> : null}
          </div>
          <Button size="sm" variant="primary" icon="chevron-right" onClick={() => openItem({ id: active.challengeId, kind: 'challenge' })}>
            {t('modes.continue')}
          </Button>
          <Button size="sm" variant="ghost" icon="x" onClick={() => send({ type: 'trial.abandon' })}>
            {t('trial.abandon')}
          </Button>
        </div>
      ) : null}
      <div className="ca-grid">
        {app.modes.map((mode) => (
          <ModeCard key={mode.id} mode={mode} app={app} />
        ))}
        <Card as="article" className="ca-col-6">
          <SectionTitle>{t('sidebar.sandbox')}</SectionTitle>
          <p className="ca-muted">{t('modes.sandbox.desc')}</p>
          <Button icon="terminal" onClick={() => send({ type: 'sandbox.open' })}>
            {t('sidebar.sandbox')}
          </Button>
        </Card>
      </div>
    </div>
  );
}

/** Compact operator view in the activity bar. */
import type { AppState } from '../../shared/viewModels';
import { send } from '../bridge';
import { Button, Card, ProgressBar, SectionTitle } from '../design/components';
import { useT } from '../i18n';

export function Sidebar({ app }: { app: AppState }) {
  const { t } = useT();
  const pr = app.progression;
  const rec = app.recommendation.primary;
  if (!app.profile) {
    return (
      <div className="ca-sidebar">
        <Card variant="hero">
          <div className="ca-logo" style={{ marginBottom: 'var(--ca-s-3)' }}>
            CODE<span className="ca-logo__slash">//</span>ASCEND
          </div>
          <p className="ca-muted">{t('sidebar.welcome')}</p>
          <Button variant="primary" block icon="bolt" onClick={() => send({ type: 'panel.open', route: 'boot' })}>
            {t('sidebar.start')}
          </Button>
        </Card>
      </div>
    );
  }
  return (
    <div className="ca-sidebar">
      <Card>
        <div className="ca-rank">{pr.rank.title}</div>
        <div style={{ fontWeight: 700, fontSize: 'var(--ca-fs-lg)' }}>{app.profile.callsign}</div>
        <div className="ca-spread ca-mono ca-muted" style={{ fontSize: 'var(--ca-fs-xs)', margin: '8px 0 4px' }}>
          <span>
            {t('common.lv')} {pr.level}
          </span>
          <span>
            {pr.xpIntoLevel}/{pr.xpForNext} XP
          </span>
        </div>
        <ProgressBar value={pr.xpIntoLevel} max={pr.xpForNext} label="XP" />
      </Card>
      {rec ? (
        <Card variant="hero">
          <SectionTitle>{t('sidebar.next')}</SectionTitle>
          <div style={{ fontWeight: 700 }}>{rec.title ?? t(`rec.kind.${rec.kind}`)}</div>
          <p className="ca-muted" style={{ fontSize: 'var(--ca-fs-sm)' }}>
            {t(rec.reason, rec.params)}
          </p>
          <Button
            variant="primary"
            block
            icon="play"
            onClick={() => {
              if (rec.itemId && rec.itemType && rec.itemType !== 'lesson') send({ type: 'challenge.open', challengeId: rec.itemId });
              else if (rec.itemId) send({ type: 'panel.open', route: `lesson/${rec.itemId}` });
              else send({ type: 'panel.open', route: rec.kind === 'review' || rec.kind === 'comeback' ? 'review' : 'home' });
            }}
          >
            {t('home.engage')}
          </Button>
        </Card>
      ) : null}
      <Button block icon="home" onClick={() => send({ type: 'panel.open', route: 'home' })}>
        {t('sidebar.open')}
      </Button>
      <Button block variant="ghost" icon="tree" onClick={() => send({ type: 'panel.open', route: 'tree' })}>
        {t('sidebar.tree')}
      </Button>
      <Button block variant="ghost" icon="flask" onClick={() => send({ type: 'sandbox.open' })}>
        {t('sidebar.sandbox')}
      </Button>
    </div>
  );
}

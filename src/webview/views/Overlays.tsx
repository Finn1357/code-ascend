/** Reward overlay, NEXUS companion bubble and toasts. */
import { useEffect } from 'react';
import { Button, Modal, Tag } from '../design/components';
import { Icon } from '../design/icons';
import { useT } from '../i18n';
import { dismissReward, setState, useStore } from '../store';

export function RewardOverlay() {
  const { t } = useT();
  const reward = useStore((s) => s.rewards[0]);
  const levelUp = reward ? reward.levelAfter > reward.levelBefore : false;
  const compact = reward ? !levelUp && reward.achievements.length === 0 && reward.themes.length === 0 && reward.xpGained <= 25 : false;

  useEffect(() => {
    if (!reward || !compact) return;
    const id = window.setTimeout(dismissReward, 3500);
    return () => window.clearTimeout(id);
  }, [reward, compact]);

  if (!reward) return null;

  if (compact) {
    return (
      <div className="ca-toasts" style={{ top: 'var(--ca-s-4)', bottom: 'auto' }} role="status" aria-live="polite">
        <div className="ca-toast ca-toast--success">
          <Icon name="bolt" className="ca-accent" />
          <div className="ca-grow">
            {reward.xpGained > 0 ? <strong className="ca-mono">+{reward.xpGained} XP</strong> : null}
            {reward.xp.map((x) => (
              <div key={x.key} className="ca-muted" style={{ fontSize: 'var(--ca-fs-sm)' }}>
                {x.reason}
              </div>
            ))}
            {reward.competence.map((c) => (
              <div key={c.skillId} className="ca-muted" style={{ fontSize: 'var(--ca-fs-sm)' }}>
                {c.title}: {t(`competence.${c.before}`)} → <span className="ca-accent">{t(`competence.${c.after}`)}</span>
              </div>
            ))}
          </div>
          <button type="button" className="ca-icon-btn" aria-label={t('common.close')} onClick={dismissReward}>
            <Icon name="x" size={14} />
          </button>
        </div>
      </div>
    );
  }

  return (
    <Modal title={t('reward.title')} onClose={dismissReward} actions={<Button variant="primary" onClick={dismissReward}>{t('reward.continue')}</Button>}>
      <div className="ca-stack" role="status" aria-live="polite">
        {reward.xpGained > 0 ? (
          <div className="ca-reward__xp ca-accent">
            +{reward.xpGained} <span style={{ fontSize: 'var(--ca-fs-xl)' }}>XP</span>
          </div>
        ) : null}
        <div className="ca-reward__lines">
          {reward.xp.map((x, i) => (
            <div key={x.key} className="ca-reward__line" style={{ animationDelay: `${i * 90}ms` }}>
              <span>{x.reason}</span>
              <span className="ca-accent">+{x.amount}</span>
            </div>
          ))}
        </div>
        {levelUp ? (
          <div className="ca-levelup ca-enter">
            <div className="ca-reward__headline">{t('reward.levelUp', { level: reward.levelAfter })}</div>
            {reward.rankAfter !== reward.rankBefore ? <div className="ca-accent-2">{t('reward.rankUp', { rank: reward.rankAfter })}</div> : null}
            {reward.skillPointsGained ? <div className="ca-muted">{t('reward.sp', { n: reward.skillPointsGained })}</div> : null}
          </div>
        ) : null}
        {reward.achievements.map((a) => (
          <div key={a.id} className="ca-row ca-enter" style={{ gap: 'var(--ca-s-3)' }}>
            <span className="ca-achievement__icon" style={{ color: 'var(--ca-accent)' }}>
              <Icon name={a.icon} size={20} />
            </span>
            <div>
              <div className="ca-label" style={{ margin: 0 }}>
                {t('reward.achievement')}
              </div>
              <strong>{a.title}</strong>
              <div className="ca-muted" style={{ fontSize: 'var(--ca-fs-sm)' }}>
                {a.description}
              </div>
            </div>
          </div>
        ))}
        {reward.themes.map((name) => (
          <Tag key={name} tone="accent-2" icon="sparkle">
            {t('reward.theme', { name })}
          </Tag>
        ))}
        {reward.competence.length ? (
          <div>
            <div className="ca-label">{t('reward.competence')}</div>
            {reward.competence.map((c) => (
              <div key={c.skillId} className="ca-spread" style={{ fontSize: 'var(--ca-fs-md)' }}>
                <span>{c.title}</span>
                <span className="ca-mono">
                  {t(`competence.${c.before}`)} → <span className="ca-accent">{t(`competence.${c.after}`)}</span>
                </span>
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </Modal>
  );
}

export function NexusBubble() {
  const { t } = useT();
  const nexus = useStore((s) => s.nexus);
  useEffect(() => {
    if (!nexus) return;
    const id = window.setTimeout(() => setState({ nexus: null }), 8000);
    return () => window.clearTimeout(id);
  }, [nexus]);
  if (!nexus) return null;
  return (
    <aside className="ca-nexus" data-mood={nexus.mood} role="status" aria-live="polite" key={nexus.at}>
      <span className="ca-nexus__glyph" aria-hidden>
        <span>N</span>
      </span>
      <div className="ca-grow">
        <div className="ca-nexus__name">{t('nexus.name')} //</div>
        <div className="ca-nexus__line">{nexus.line}</div>
      </div>
      <button type="button" className="ca-icon-btn" aria-label={t('nexus.dismiss')} onClick={() => setState({ nexus: null })}>
        <Icon name="x" size={14} />
      </button>
    </aside>
  );
}

export function Toasts() {
  const toasts = useStore((s) => s.toasts);
  if (!toasts.length) return null;
  return (
    <div className="ca-toasts" role="status" aria-live="polite">
      {toasts.map((toast) => (
        <div key={toast.id} className={`ca-toast ca-toast--${toast.level}`}>
          <Icon name={toast.level === 'error' ? 'alert' : toast.level === 'success' ? 'check' : 'bolt'} />
          <span>{toast.message}</span>
        </div>
      ))}
    </div>
  );
}

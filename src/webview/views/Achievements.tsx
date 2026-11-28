import type { AppState } from '../../shared/viewModels';
import { Card } from '../design/components';
import { Icon } from '../design/icons';
import { formatDate, useT } from '../i18n';
import { PageHead } from './common';

export function Achievements({ app }: { app: AppState }) {
  const { t, lang } = useT();
  const unlocked = app.achievements.filter((a) => a.unlockedAt).length;
  const sorted = [...app.achievements].sort((a, b) => Number(!!b.unlockedAt) - Number(!!a.unlockedAt) || Number(a.hidden) - Number(b.hidden));
  return (
    <div>
      <PageHead kicker={t('home.achievements.count', { n: unlocked, total: app.achievements.length })} title={t('ach.title')}>
        <p className="ca-muted" style={{ maxWidth: 460, margin: 0, fontSize: 'var(--ca-fs-sm)' }}>
          {t('ach.subtitle')}
        </p>
      </PageHead>
      <div className="ca-achievements">
        {sorted.map((a) => {
          const secret = a.hidden && !a.unlockedAt;
          return (
            <Card key={a.id} as="article" variant={a.unlockedAt ? 'holo' : undefined}>
              <div className="ca-achievement" data-unlocked={!!a.unlockedAt}>
                <span className="ca-achievement__icon">
                  <Icon name={secret ? 'lock' : a.icon} size={20} />
                </span>
                <div className="ca-grow">
                  <div className="ca-achievement__title">{secret ? t('ach.hidden') : a.title}</div>
                  <div className="ca-achievement__desc">{secret ? t('ach.hiddenDesc') : a.description}</div>
                  {a.unlockedAt ? (
                    <div className="ca-mono ca-accent" style={{ fontSize: 'var(--ca-fs-xs)', marginTop: 4 }}>
                      {t('ach.unlocked', { date: formatDate(a.unlockedAt, lang) })}
                    </div>
                  ) : null}
                </div>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

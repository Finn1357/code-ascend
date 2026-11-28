/** Course path: modules with lessons, missions, boss and project. */
import { useEffect } from 'react';
import type { AppState } from '../../shared/viewModels';
import { send } from '../bridge';
import { Button, Card, Ring, Tag } from '../design/components';
import { useT } from '../i18n';
import { activePack, CourseSwitch, ItemCard, PageHead } from './common';

export function PathView({ app, anchor }: { app: AppState; anchor?: string }) {
  const { t } = useT();
  const pack = activePack(app);

  useEffect(() => {
    if (anchor) document.getElementById(`module-${anchor}`)?.scrollIntoView({ block: 'start' });
  }, [anchor]);

  if (!pack) return null;
  return (
    <div>
      <PageHead kicker={t('path.title')} title={pack.title}>
        <div className="ca-stack" style={{ gap: 'var(--ca-s-2)', maxWidth: 520 }}>
          <CourseSwitch app={app} />
          <p className="ca-muted" style={{ margin: 0 }}>
            {pack.description}
          </p>
        </div>
      </PageHead>
      {pack.modules.map((m, index) => {
        const placement = new Set(m.placement);
        const skippable = !m.items.some((i) => i.type === 'boss' || i.type === 'project');
        return (
          <Card key={m.id} className="ca-module" as="article">
            <div className="ca-module__head" id={`module-${m.id}`}>
              <span className="ca-module__index" aria-hidden>
                {String(index + 1).padStart(2, '0')}
              </span>
              <div className="ca-grow">
                <div className="ca-kicker">{t('path.module', { n: index + 1 })}</div>
                <h2 style={{ fontSize: 'var(--ca-fs-xl)' }}>{m.title}</h2>
                <p className="ca-muted" style={{ margin: 0 }}>
                  {m.summary}
                </p>
              </div>
              <Ring value={m.done} max={m.total} size={52} label={`${m.done}/${m.total}`} />
            </div>
            <div className="ca-row-wrap" style={{ marginBottom: 'var(--ca-s-3)' }}>
              {m.testedOut ? <Tag tone="accent-3">{t('path.testedOut')}</Tag> : null}
              {m.skipped ? <Tag>{t('path.skipped')}</Tag> : null}
              {m.placement.length && !m.testedOut ? <span className="ca-muted" style={{ fontSize: 'var(--ca-fs-sm)' }}>{t('path.placement', { n: m.placement.length })}</span> : null}
              {skippable ? (
                <Button size="sm" variant="ghost" onClick={() => send({ type: 'module.skip', packId: m.packId, moduleId: m.id, skip: !m.skipped })}>
                  {m.skipped ? t('path.unskip') : t('path.skip')}
                </Button>
              ) : null}
            </div>
            <div className="ca-items">
              {m.items.map((item) => (
                <ItemCard key={item.id} item={item} placement={placement.has(item.id)} />
              ))}
            </div>
          </Card>
        );
      })}
    </div>
  );
}

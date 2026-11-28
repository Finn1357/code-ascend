/** Shared view helpers. */
import { LANGUAGE_INFO } from '../../core/content/languages';
import type { AppState, ItemSummary, PackView, RecommendationView, SkillTreeView } from '../../shared/viewModels';
import { send } from '../bridge';
import { Difficulty, Segmented, Tag } from '../design/components';
import { Icon } from '../design/icons';
import { useT } from '../i18n';
import { navigate } from '../store';

export const TYPE_ICON: Record<string, string> = {
  lesson: 'book',
  'write-code': 'code',
  'complete-code': 'code',
  'fix-bug': 'bug',
  refactor: 'broom',
  algorithm: 'chart',
  optimize: 'bolt',
  'predict-output': 'eye',
  quiz: 'quiz',
  boss: 'skull',
  project: 'blueprint',
};

export function openItem(item: { id: string; kind?: 'lesson' | 'challenge'; type?: string }): void {
  const kind = item.kind ?? (item.type === 'lesson' ? 'lesson' : 'challenge');
  if (kind === 'lesson') navigate(`lesson/${item.id}`);
  else {
    navigate(`challenge/${item.id}`);
    send({ type: 'challenge.open', challengeId: item.id });
  }
}

export function openRecommendation(rec: RecommendationView): void {
  if (rec.kind === 'review' || rec.kind === 'comeback') {
    navigate('review');
    return;
  }
  if (rec.kind === 'complete') {
    send({ type: 'sandbox.open' });
    return;
  }
  if (rec.itemId) openItem({ id: rec.itemId, ...(rec.itemType ? { type: rec.itemType } : {}) });
}

export function TypeTag({ type }: { type: string }) {
  const { t } = useT();
  const tone = type === 'boss' ? 'danger' : type === 'project' ? 'accent-2' : type === 'lesson' ? 'accent-3' : undefined;
  return (
    <Tag icon={TYPE_ICON[type] ?? 'node'} {...(tone ? { tone } : {})}>
      {t(`type.${type}`)}
    </Tag>
  );
}

export function StatusTag({ status }: { status: string }) {
  const { t } = useT();
  const tone = status === 'completed' ? 'accent' : status === 'in-progress' ? 'warning' : status === 'mastered' ? 'accent-2' : undefined;
  if (status === 'available') return null;
  return (
    <Tag {...(tone ? { tone } : {})} icon={status === 'locked' ? 'lock' : status === 'completed' ? 'check' : undefined}>
      {t(`status.${status}`)}
    </Tag>
  );
}

export function ItemCard({ item, placement }: { item: ItemSummary; placement?: boolean }) {
  const { t } = useT();
  return (
    <button type="button" className="ca-item" data-status={item.status} data-type={item.type} onClick={() => openItem(item)}>
      <span className="ca-spread">
        <TypeTag type={item.type} />
        {item.difficulty ? <Difficulty level={item.difficulty} label={t('common.difficulty', { n: item.difficulty })} /> : null}
      </span>
      <span className="ca-item__title">{item.title}</span>
      <span className="ca-row-wrap ca-muted" style={{ fontSize: 'var(--ca-fs-xs)' }}>
        <span className="ca-mono">{t('common.minutes', { n: item.minutes })}</span>
        {item.xp ? <span className="ca-mono">· {item.xp} XP</span> : null}
        <StatusTag status={item.status} />
        {item.solo ? <Tag tone="accent-2" icon="star">{t('ch.solvedSolo')}</Tag> : null}
        {placement ? <Tag tone="accent-3" icon="target">{t('path.placementTag')}</Tag> : null}
      </span>
    </button>
  );
}

export function ListItem({ item }: { item: ItemSummary }) {
  const { t } = useT();
  return (
    <button type="button" className="ca-list-item" onClick={() => openItem(item)}>
      <Icon name={TYPE_ICON[item.type] ?? 'node'} />
      <span className="ca-grow">
        <span className="ca-list-item__title" style={{ display: 'block' }}>
          {item.title}
        </span>
        <span className="ca-list-item__meta">
          {t(`type.${item.type}`)} · {t('common.minutes', { n: item.minutes })}
        </span>
      </span>
      <Icon name="chevron-right" size={14} />
    </button>
  );
}

/** The pack the learner's path currently follows. */
export function activePack(app: AppState): PackView | undefined {
  return app.packs.find((p) => p.active) ?? app.packs[0];
}

export function activeTree(app: AppState): SkillTreeView | undefined {
  const pack = activePack(app);
  return app.trees.find((tr) => tr.packId === pack?.id) ?? app.trees[0];
}

/** Switches the active course (only rendered when more than one pack is installed). Progress is kept per pack. */
export function CourseSwitch({ app }: { app: AppState }) {
  const { t } = useT();
  const pack = activePack(app);
  if (app.packs.length < 2 || !pack) return null;
  return (
    <Segmented
      label={t('path.switch')}
      value={pack.id}
      options={app.packs.map((p) => ({ value: p.id, label: LANGUAGE_INFO[p.language].title }))}
      onChange={(packId) => send({ type: 'path.select', packId })}
    />
  );
}

export function PageHead({ kicker, title, children }: { kicker: string; title: string; children?: React.ReactNode }) {
  return (
    <header className="ca-page-head">
      <div>
        <div className="ca-kicker">{kicker}</div>
        <h1 className="ca-page-title">{title}</h1>
      </div>
      {children}
    </header>
  );
}

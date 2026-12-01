/** Developer Command Center — the hub. Everything shown is derived from real save data. */
import type { AppState } from '../../shared/viewModels';
import { send } from '../bridge';
import { Button, Card, Difficulty, Empty, ProgressBar, Ring, SectionTitle, Stat, Tag } from '../design/components';
import { Icon } from '../design/icons';
import { formatDuration, formatRelative, useT } from '../i18n';
import { navigate } from '../store';
import { activePack, activeTree, ListItem, openItem, openRecommendation, TypeTag } from './common';

export function CommandCenter({ app }: { app: AppState }) {
  const { t, lang } = useT();
  const { progression: pr, stats, recommendation, profile } = app;
  const primary = recommendation.primary;
  const pack = activePack(app);
  const boss = pack?.modules.flatMap((m) => m.items).find((i) => i.type === 'boss');
  const tree = activeTree(app);
  const runtimeTitle = app.runtime.title ?? 'Python';
  const installUrl =
    app.runtime.language === 'java' ? 'https://adoptium.net/temurin/releases/' : app.runtime.language === 'python' || !app.runtime.language ? 'https://www.python.org/downloads/' : 'https://nodejs.org/en/download';
  const unlocked = app.achievements.filter((a) => a.unlockedAt);
  const recentAchievements = [...unlocked].sort((a, b) => (b.unlockedAt ?? '').localeCompare(a.unlockedAt ?? '')).slice(0, 3);
  const initials = (profile?.callsign ?? '?').slice(0, 2).toUpperCase();

  return (
    <div className="ca-stack-lg">
      {app.comeback.active ? (
        <div className="ca-banner ca-enter" role="status">
          <Icon name="sunrise" size={22} />
          <div className="ca-grow">
            <strong>{t('home.comeback.title')}</strong>
            <div className="ca-muted">{t('home.comeback.text')}</div>
          </div>
          <Button variant="primary" onClick={() => navigate('review')}>
            {t('home.comeback.go')}
          </Button>
        </div>
      ) : null}

      {!app.trusted ? (
        <div className="ca-banner ca-banner--warning" role="status">
          <Icon name="shield" size={22} />
          <div className="ca-grow">
            <strong>{t('home.restricted.title')}</strong>
            <div className="ca-muted">{t('home.restricted.text')}</div>
          </div>
          <Button onClick={() => send({ type: 'trust.manage' })}>{t('home.restricted.manage')}</Button>
        </div>
      ) : app.runtime.status === 'missing' || app.runtime.status === 'error' ? (
        <div className="ca-banner ca-banner--warning" role="status">
          <Icon name="alert" size={22} />
          <div className="ca-grow">
            <strong>{t('home.runtime.missing.title', { runtime: runtimeTitle })}</strong>
            <div className="ca-muted">{app.runtime.message ?? t('home.runtime.missing.text', { runtime: runtimeTitle })}</div>
          </div>
          <Button onClick={() => send({ type: 'openExternal', url: installUrl })} icon="external">
            {t('home.runtime.install', { runtime: runtimeTitle })}
          </Button>
          <Button onClick={() => send({ type: 'runtime.recheck' })} icon="sync">
            {t('home.runtime.recheck')}
          </Button>
        </div>
      ) : null}

      {app.contentIssues.length ? (
        <div className="ca-banner ca-banner--warning" role="status">
          <Icon name="alert" size={18} />
          <span>{t('home.contentIssues', { n: app.contentIssues.length })}</span>
        </div>
      ) : null}

      <div className="ca-grid">
        {/* Profile */}
        <Card className="ca-col-4 ca-enter" label={profile?.callsign ?? ''}>
          <div className="ca-profile-card">
            <div className="ca-avatar" aria-hidden>
              <span className="ca-avatar__initials">{initials}</span>
              <span className="ca-avatar__level">
                {t('common.lv')} {pr.level}
              </span>
            </div>
            <div className="ca-grow">
              <div className="ca-rank">{pr.rank.title}</div>
              <div className="ca-callsign">{profile?.callsign}</div>
              <div className="ca-muted ca-mono" style={{ fontSize: 'var(--ca-fs-xs)' }}>
                {pr.xp.toLocaleString(lang)} XP · {t('home.sp')}: {pr.skillPoints.available}
              </div>
            </div>
          </div>
          <div style={{ marginTop: 'var(--ca-s-4)' }}>
            <div className="ca-spread ca-mono ca-muted" style={{ fontSize: 'var(--ca-fs-xs)', marginBottom: 6 }}>
              <span>
                {t('common.lv')} {pr.level}
              </span>
              <span>
                {pr.xpIntoLevel} / {pr.xpForNext} XP
              </span>
              <span>
                {t('common.lv')} {pr.level + 1}
              </span>
            </div>
            <ProgressBar value={pr.xpIntoLevel} max={pr.xpForNext} label={`XP ${pr.xpIntoLevel}/${pr.xpForNext}`} thick />
          </div>
          <p className="ca-muted" style={{ fontSize: 'var(--ca-fs-sm)', margin: 'var(--ca-s-3) 0 0' }}>
            {pr.nextRank
              ? `${t('home.rank.next', { rank: pr.nextRank.title })} — ${
                  pr.nextRank.gateText ? t('home.rank.needs', { level: pr.nextRank.minLevel, gate: t(`rank.gate.${pr.nextRank.id}`) }) : t('home.rank.needsLevel', { level: pr.nextRank.minLevel })
                }`
              : t('home.rank.max')}
          </p>
        </Card>

        {/* Next objective */}
        <Card className="ca-col-8 ca-enter" variant="hero">
          <div className="ca-hero-objective">
            <SectionTitle>{t('home.next')}</SectionTitle>
            {primary ? (
              <>
                <div className="ca-row-wrap">
                  <Tag tone="accent">{t(`rec.kind.${primary.kind}`)}</Tag>
                  {primary.itemType ? <TypeTag type={primary.itemType} /> : null}
                  {primary.minutes ? <Tag>{t('common.minutes', { n: primary.minutes })}</Tag> : null}
                  {primary.difficulty ? <Difficulty level={primary.difficulty} label={t('common.difficulty', { n: primary.difficulty })} /> : null}
                </div>
                <div className="ca-hero-objective__title">{primary.title ?? t(primary.kind === 'complete' ? 'rec.kind.complete' : 'rec.memorySync')}</div>
                <div className="ca-hero-objective__reason">{t(primary.reason, primary.params)}</div>
                <div className="ca-hero-objective__actions">
                  <Button variant="primary" size="lg" icon="play" onClick={() => openRecommendation(primary)} autoFocus>
                    {t('home.engage')}
                  </Button>
                  {recommendation.alternatives.map((alt) => (
                    <Button key={`${alt.kind}-${alt.itemId ?? ''}`} variant="ghost" onClick={() => openRecommendation(alt)} title={t(alt.reason, alt.params)}>
                      {t(`rec.kind.${alt.kind}`)}
                      {alt.title ? `: ${alt.title}` : ''}
                    </Button>
                  ))}
                </div>
              </>
            ) : null}
          </div>
        </Card>

        {/* Learning path */}
        <Card className="ca-col-8">
          <SectionTitle extra={<button className="ca-btn ca-btn--ghost ca-btn--sm" onClick={() => navigate('path')}>{t('common.open')}</button>}>
            {t('home.path')}
          </SectionTitle>
          <div className="ca-stack">
            <div className="ca-row" style={{ gap: 'var(--ca-s-4)' }}>
              <Icon name="terminal" size={22} />
              <div className="ca-grow">
                <div style={{ fontWeight: 700 }}>{pack?.title}</div>
                <div className="ca-muted" style={{ fontSize: 'var(--ca-fs-sm)' }}>
                  {stats.lessonsCompleted}/{stats.lessonsTotal} {t('stat.lessons')} · {stats.challengesSolved}/{stats.challengesTotal} {t('stat.solved')}
                </div>
              </div>
            </div>
            <div className="ca-grid" style={{ gap: 'var(--ca-s-3)' }}>
              {pack?.modules.map((m, i) => (
                <button
                  key={m.id}
                  type="button"
                  className="ca-item ca-col-6"
                  style={{ minHeight: 0 }}
                  data-status={m.done === m.total ? 'completed' : m.done > 0 ? 'in-progress' : m.skipped || m.testedOut ? 'skipped' : 'available'}
                  onClick={() => navigate(`path#${m.id}`)}
                >
                  <span className="ca-row">
                    <Ring value={m.done} max={m.total} size={38} label={`${m.done}/${m.total}`} />
                    <span className="ca-grow">
                      <span className="ca-mono ca-muted" style={{ fontSize: 'var(--ca-fs-xs)' }}>
                        {String(i + 1).padStart(2, '0')}
                      </span>
                      <span className="ca-item__title" style={{ display: 'block' }}>
                        {m.title}
                      </span>
                    </span>
                    {m.skipped ? <Tag>{t('path.skipped')}</Tag> : m.testedOut ? <Tag tone="accent-3">{t('path.testedOut')}</Tag> : null}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </Card>

        {/* Boss */}
        {boss ? (
          <Card className="ca-col-4" variant="boss" onClick={() => openItem(boss)} label={boss.title}>
            <SectionTitle>{t('home.boss')}</SectionTitle>
            <div className="ca-row" style={{ gap: 'var(--ca-s-4)' }}>
              <Icon name="skull" size={40} className="ca-danger" />
              <div className="ca-grow">
                <div className="ca-boss-name" style={{ fontSize: 'var(--ca-fs-lg)' }}>
                  {boss.title}
                </div>
                <div className="ca-muted" style={{ fontSize: 'var(--ca-fs-sm)' }}>
                  {boss.status === 'completed' ? t('home.boss.defeated') : boss.status === 'locked' ? t('home.boss.locked') : `${boss.xp ?? 0} XP · ${t('common.minutes', { n: boss.minutes })}`}
                </div>
              </div>
            </div>
          </Card>
        ) : null}

        {/* Daily */}
        <Card className="ca-col-4">
          <SectionTitle extra={<Tag tone="accent-3">{t('ch.daily')}</Tag>}>{t('home.daily')}</SectionTitle>
          {app.daily ? (
            <div className="ca-stack">
              <div className="ca-row">
                <TypeTag type={app.daily.type} />
                <span className="ca-mono ca-muted" style={{ fontSize: 'var(--ca-fs-xs)' }}>
                  {t('common.minutes', { n: app.daily.minutes })}
                </span>
              </div>
              <div style={{ fontWeight: 700, fontSize: 'var(--ca-fs-lg)' }}>{app.daily.title}</div>
              <div className="ca-muted" style={{ fontSize: 'var(--ca-fs-sm)' }}>
                {app.daily.completed ? t('home.daily.done') : t('home.daily.desc', { xp: app.daily.xp })}
              </div>
              {!app.daily.completed ? (
                <Button icon="play" onClick={() => openItem({ id: app.daily!.challengeId, type: app.daily!.type })}>
                  {t('home.engage')}
                </Button>
              ) : null}
            </div>
          ) : (
            <p className="ca-muted">{t('home.daily.none')}</p>
          )}
        </Card>

        {/* Weekly Ops */}
        <Card className="ca-col-8">
          <SectionTitle extra={app.weekly ? <span className="ca-mono ca-faint">{t('home.weekly.ends', { when: formatRelative(app.weekly.endsAt, lang) })}</span> : undefined}>
            {t('home.weekly')}
          </SectionTitle>
          {app.weekly ? (
            <div className="ca-stack">
              {app.weekly.objectives.map((o) => (
                <div key={o.id} className="ca-weekly-row" data-done={o.done}>
                  <span className={o.done ? 'ca-accent' : 'ca-faint'} aria-hidden>
                    {o.done ? '✓' : '○'}
                  </span>
                  <span className="ca-grow">
                    {t(`weekly.obj.${o.id}`, { n: o.target })}
                    {o.done ? <span className="ca-sr-only"> — {t('home.weekly.done')}</span> : null}
                  </span>
                  <span className="ca-mono ca-muted ca-weekly-row__count">
                    {o.progress}/{o.target}
                  </span>
                  <span className="ca-weekly-row__bar">
                    <ProgressBar value={o.progress} max={o.target} label={`${t(`weekly.obj.${o.id}`, { n: o.target })} ${o.progress}/${o.target}`} />
                  </span>
                  <Tag tone={o.earned ? 'accent' : undefined} icon={o.earned ? 'check' : undefined}>
                    +{o.xp} XP
                  </Tag>
                </div>
              ))}
              <p className="ca-muted" style={{ margin: 0, fontSize: 'var(--ca-fs-sm)' }}>
                {app.weekly.bonusEarned ? t('home.weekly.allDone') : `${t('home.weekly.bonus', { xp: app.weekly.bonusXp })} · ${t('home.weekly.note')}`}
              </p>
            </div>
          ) : (
            <p className="ca-muted">{t('home.weekly.none')}</p>
          )}
        </Card>

        {/* Memory sync */}
        <Card className="ca-col-4">
          <SectionTitle>{t('home.review')}</SectionTitle>
          <div className="ca-stack">
            <div className="ca-row">
              <Icon name="sync" size={22} className={app.review.dueSkills ? 'ca-accent' : 'ca-muted'} />
              <span>
                {app.review.dueSkills
                  ? t('home.review.due', { n: app.review.dueSkills })
                  : app.review.nextDueAt
                    ? t('home.review.none', { when: formatRelative(app.review.nextDueAt, lang) })
                    : t('home.review.empty')}
              </span>
            </div>
            <Button disabled={!app.review.dueSkills && !app.comeback.active} onClick={() => navigate('review')} icon="sync">
              {t('home.review.start')}
            </Button>
          </div>
        </Card>

        {/* Quick session: a next step per rough time budget — guidance, no timer */}
        <Card className="ca-col-8">
          <SectionTitle>{t('home.quick')}</SectionTitle>
          <div className="ca-quick">
            {app.quickSessions.map((s) => (
              <div key={s.budget} className="ca-quick__row">
                <span className="ca-mono ca-accent-3 ca-quick__budget">{s.budget === 60 ? t('home.quick.long') : t('home.quick.budget', { n: s.budget })}</span>
                {s.kind === 'review' ? (
                  <Button size="sm" variant="ghost" icon="sync" onClick={() => navigate('review')}>
                    {t('home.quick.review', { n: s.dueSkills })}
                  </Button>
                ) : s.kind === 'item' ? (
                  <Button size="sm" variant="ghost" icon="chevron-right" onClick={() => openItem(s.item)}>
                    {t(`type.${s.item.type}`)}: {s.item.title}
                  </Button>
                ) : (
                  <span className="ca-faint">{t(`home.quick.${s.reason}`)}</span>
                )}
              </div>
            ))}
          </div>
          <p className="ca-faint" style={{ fontSize: 'var(--ca-fs-sm)', margin: 'var(--ca-s-3) 0 0' }}>
            {t('home.quick.note')}
          </p>
        </Card>

        {/* What you can do now: competence as capabilities, not points */}
        <Card className="ca-col-4">
          <SectionTitle>{t('home.capabilities')}</SectionTitle>
          {app.capabilities.length ? (
            <ul className="ca-capabilities">
              {app.capabilities.map((c) => (
                <li key={c.skillId}>
                  <strong>{c.title}</strong> <Tag tone="accent">{t(`competence.${c.level}`)}</Tag>
                  <span className="ca-muted">{c.description}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="ca-muted">{t('home.capabilities.empty')}</p>
          )}
        </Card>

        {/* Active / recent */}
        <Card className="ca-col-4">
          <SectionTitle>{t('home.active')}</SectionTitle>
          {app.activeChallenges.length ? (
            <div className="ca-list">
              {app.activeChallenges.map((i) => (
                <ListItem key={i.id} item={i} />
              ))}
            </div>
          ) : (
            <p className="ca-muted">{t('home.active.empty')}</p>
          )}
        </Card>

        {/* Skill tree preview */}
        <Card className="ca-col-4" onClick={() => navigate('tree')} label={t('home.tree.open')}>
          <SectionTitle>{t('home.tree')}</SectionTitle>
          <div className="ca-mini-tree" aria-hidden>
            {tree?.nodes.map((n) => <span key={n.id} className="ca-mini-node" data-state={n.state} title={n.title} />)}
          </div>
          <p className="ca-muted" style={{ fontSize: 'var(--ca-fs-sm)', margin: 'var(--ca-s-3) 0 0' }}>
            {stats.skillsIndependent} {t('competence.4')} · {stats.skillsMastered} {t('status.mastered')}
          </p>
        </Card>

        {/* Achievements */}
        <Card className="ca-col-4" onClick={() => navigate('achievements')} label={t('home.achievements')}>
          <SectionTitle extra={t('home.achievements.count', { n: unlocked.length, total: app.achievements.length })}>{t('home.achievements')}</SectionTitle>
          {recentAchievements.length ? (
            <div className="ca-list">
              {recentAchievements.map((a) => (
                <div key={a.id} className="ca-row" style={{ padding: '6px 0' }}>
                  <Icon name={a.icon} className="ca-accent" />
                  <span style={{ fontWeight: 600 }}>{a.title}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="ca-muted">{t('ach.subtitle')}</p>
          )}
        </Card>

        {/* Personal bests */}
        <Card className="ca-col-4">
          <SectionTitle>{t('home.bests')}</SectionTitle>
          <div className="ca-stack">
            <Stat value={stats.longestSoloChain} label={t('best.soloChain')} />
            <Stat value={stats.hardestSolo ? `T${stats.hardestSolo}` : '—'} label={t('best.hardest')} />
            <Stat value={stats.fastestBossMs !== undefined ? formatDuration(stats.fastestBossMs) : '—'} label={t('best.boss')} />
          </div>
        </Card>

        {/* Technologies */}
        <Card className="ca-col-4">
          <SectionTitle>{t('home.tech')}</SectionTitle>
          {app.technologies.map((tech) => (
            <div key={tech.language} className="ca-stack" style={{ gap: 6 }}>
              <div className="ca-spread">
                <strong>{tech.title}</strong>
                <span className="ca-mono ca-muted" style={{ fontSize: 'var(--ca-fs-xs)' }}>
                  {t('home.tech.desc', { n: tech.independent, total: tech.total })}
                </span>
              </div>
              <ProgressBar value={tech.independent} max={tech.total} variant="purple" label={`${tech.title} ${tech.independent}/${tech.total}`} />
            </div>
          ))}
        </Card>

        {/* Stats */}
        <Card className="ca-col-8">
          <SectionTitle extra={<button className="ca-btn ca-btn--ghost ca-btn--sm" onClick={() => navigate('stats')}>{t('home.stats.open')}</button>}>
            {t('home.stats')}
          </SectionTitle>
          <div className="ca-stat-grid">
            <Stat value={`${stats.challengesSolved}/${stats.challengesTotal}`} label={t('stat.solved')} />
            <Stat value={`${stats.lessonsCompleted}/${stats.lessonsTotal}`} label={t('stat.lessons')} />
            <Stat value={stats.testsPassed} label={t('stat.tests')} />
            <Stat value={stats.bugsFixed} label={t('stat.bugs')} />
            <Stat value={`${stats.soloRate}%`} label={t('stat.solo')} />
            <Stat value={stats.runs} label={t('stat.runs')} />
            <Stat value={stats.reviewsDone} label={t('stat.reviews')} />
            {app.preferences.showStreak ? <Stat value={stats.streak} label={t('stat.streak')} /> : <Stat value={`${stats.activeDaysThisWeek}/7`} label={t('stat.activeDays')} />}
          </div>
        </Card>

        {/* Modes */}
        <Card className="ca-col-4" onClick={() => navigate('modes')} label={t('home.modes.open')}>
          <SectionTitle>{t('home.modes')}</SectionTitle>
          <div className="ca-stack">
            {app.activeTrial ? (
              <div className="ca-row">
                <Icon name={app.activeTrial.mode === 'speedrun' ? 'bolt' : 'skull'} className="ca-accent-2" />
                <strong>{t('home.modes.running', { title: app.activeTrial.title })}</strong>
              </div>
            ) : (
              <div className="ca-muted" style={{ fontSize: 'var(--ca-fs-sm)' }}>
                {t('home.modes.ready', { n: app.modes.find((m) => m.id === 'speedrun')?.entries.length ?? 0 })}
              </div>
            )}
            <div className="ca-muted" style={{ fontSize: 'var(--ca-fs-sm)' }}>
              {t('home.modes.desc')}
            </div>
          </div>
        </Card>

        <Card className="ca-col-6">
          <SectionTitle>{t('home.portfolio')}</SectionTitle>
          {app.portfolio.length ? (
            app.portfolio.map((p) => (
              <div key={p.challengeId} className="ca-row" style={{ padding: '6px 0' }}>
                <Icon name="blueprint" className="ca-accent-2" />
                <span className="ca-grow" style={{ fontWeight: 600 }}>
                  {p.title}
                </span>
                {p.exportedTo ? <Tag tone="accent">{t('home.portfolio.exported')}</Tag> : null}
              </div>
            ))
          ) : (
            <Empty>{t('home.portfolio.empty')}</Empty>
          )}
        </Card>

        <Card className="ca-col-6">
          <div className="ca-spread" style={{ flexWrap: 'wrap' }}>
            <div className="ca-row">
              <Icon name="flask" size={22} className="ca-accent-3" />
              <div>
                <strong>{t('home.sandbox')}</strong>
                <div className="ca-muted" style={{ fontSize: 'var(--ca-fs-sm)' }}>
                  {t('home.sandbox.desc')}
                </div>
              </div>
            </div>
            <div className="ca-row">
              <span className="ca-muted" style={{ fontSize: 'var(--ca-fs-sm)' }}>
                {t('home.stop')}
              </span>
              <Button icon="flask" onClick={() => send({ type: 'sandbox.open' })}>
                {t('home.sandbox.open')}
              </Button>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}

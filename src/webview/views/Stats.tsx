/** Statistics (milestone 2.5): activity, output, accuracy and per-skill history — all derived from real save data. */
import type { AppState } from '../../shared/viewModels';
import { BarChart } from '../design/BarChart';
import { Card, SectionTitle, Stat, Tag } from '../design/components';
import { formatDate, formatDuration, formatRelative, useT } from '../i18n';
import { PageHead, TypeTag } from './common';

function localDate(key: string): Date {
  const [y, m, d] = key.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d);
}

export function Stats({ app }: { app: AppState }) {
  const { t, lang } = useT();
  const s = app.insights;
  const minutes = (sec: number) => Math.round(sec / 60);
  const dash = '—';

  const activeData = s.activeDays.map((d) => {
    const date = localDate(d.date);
    return {
      key: d.date,
      label: date.toLocaleDateString(lang, { weekday: 'narrow' }),
      longLabel: date.toLocaleDateString(lang, { weekday: 'long', day: 'numeric', month: 'short' }),
      value: minutes(d.seconds),
      display: t('stats.minutes', { n: minutes(d.seconds) }),
    };
  });
  const weekData = s.solvedPerWeek.map((w) => {
    const date = localDate(w.start);
    return {
      key: w.week,
      label: date.toLocaleDateString(lang, { day: 'numeric', month: 'numeric' }),
      longLabel: t('stats.weekOf', { date: date.toLocaleDateString(lang, { day: 'numeric', month: 'short' }) }),
      value: w.count,
      display: t('stats.missionsN', { n: w.count }),
    };
  });
  const solvedTotal = s.byLanguage.reduce((n, l) => n + l.solved, 0);
  const missionsTotal = s.byLanguage.reduce((n, l) => n + l.total, 0);

  return (
    <div className="ca-stack-lg">
      <PageHead kicker={t('stats.kicker')} title={t('stats.title')}>
        <p className="ca-muted" style={{ maxWidth: 520, margin: 0, fontSize: 'var(--ca-fs-sm)' }}>
          {t('stats.subtitle')}
        </p>
      </PageHead>

      <Card>
        <div className="ca-stat-grid">
          <Stat value={s.activeWeekSeconds ? formatDuration(s.activeWeekSeconds * 1000) : dash} label={t('stats.activeWeek')} />
          <Stat value={s.activeTotalSeconds ? formatDuration(s.activeTotalSeconds * 1000) : dash} label={t('stats.activeTotal')} />
          <Stat value={`${solvedTotal}/${missionsTotal}`} label={t('stat.solved')} />
          <Stat value={s.soloRate !== null ? `${s.soloRate}%` : dash} label={t('stats.soloRate')} />
          <Stat value={s.firstTryRate !== null ? `${s.firstTryRate}%` : dash} label={t('stats.firstTry')} />
          <Stat value={s.avgRunsToSolve !== null ? String(s.avgRunsToSolve).replace('.', lang === 'de' ? ',' : '.') : dash} label={t('stats.runsToSolve')} />
        </div>
        <p className="ca-faint" style={{ fontSize: 'var(--ca-fs-xs)', margin: 'var(--ca-s-3) 0 0' }}>
          {t('stats.activeNote')}
        </p>
      </Card>

      <div className="ca-grid">
        <Card className="ca-col-6" as="section">
          <SectionTitle>{t('stats.chart.active')}</SectionTitle>
          <BarChart
            title={t('stats.chart.active')}
            data={activeData}
            formatAxis={(v) => t('stats.minutesShort', { n: Math.round(v) })}
            tableLabel={t('stats.showTable')}
            hideTableLabel={t('stats.hideTable')}
            valueHeader={t('stats.col.active')}
            emptyLabel={t('stats.chart.activeEmpty')}
          />
        </Card>
        <Card className="ca-col-6" as="section">
          <SectionTitle>{t('stats.chart.solved')}</SectionTitle>
          <BarChart
            title={t('stats.chart.solved')}
            data={weekData}
            formatAxis={(v) => (Number.isInteger(v) ? String(v) : v.toFixed(1))}
            tableLabel={t('stats.showTable')}
            hideTableLabel={t('stats.hideTable')}
            valueHeader={t('stats.col.solved')}
            emptyLabel={t('stats.chart.solvedEmpty')}
          />
        </Card>

        <Card className="ca-col-6" as="section">
          <SectionTitle>{t('stats.byCourse')}</SectionTitle>
          <table className="ca-data-table">
            <thead>
              <tr>
                <th scope="col">{t('stats.col.course')}</th>
                <th scope="col">{t('stats.col.missions')}</th>
                <th scope="col">{t('stats.col.lessons')}</th>
              </tr>
            </thead>
            <tbody>
              {s.byLanguage.map((l) => (
                <tr key={l.language}>
                  <th scope="row">{l.title}</th>
                  <td>
                    {l.solved}/{l.total}
                  </td>
                  <td>
                    {l.lessons}/{l.lessonsTotal}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <Card className="ca-col-6" as="section">
          <SectionTitle>{t('stats.byType')}</SectionTitle>
          <table className="ca-data-table">
            <thead>
              <tr>
                <th scope="col">{t('stats.col.type')}</th>
                <th scope="col">{t('stats.col.solved')}</th>
              </tr>
            </thead>
            <tbody>
              {s.byType.map((row) => (
                <tr key={row.type}>
                  <th scope="row">
                    <TypeTag type={row.type} />
                  </th>
                  <td>
                    {row.solved}/{row.total}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>

      <Card as="section">
        <SectionTitle extra={`${s.skills.length}`}>{t('stats.skills')}</SectionTitle>
        {s.skills.length === 0 ? (
          <p className="ca-muted">{t('stats.skills.empty')}</p>
        ) : (
          <div className="ca-skill-history">
            {s.skills.map((sk) => (
              <div key={sk.id} className="ca-skill-history__row">
                <div className="ca-skill-history__name">
                  <strong>{sk.title}</strong>
                  <span className="ca-mono ca-faint" style={{ fontSize: 'var(--ca-fs-xs)' }}>
                    {app.technologies.find((x) => x.language === sk.language)?.title ?? sk.language}
                  </span>
                </div>
                <ol className="ca-skill-history__steps" aria-label={t('stats.skills.timeline', { skill: sk.title })}>
                  {sk.history.map((h) => (
                    <li key={h.level} data-level={h.level}>
                      <span className="ca-skill-history__level">{t(`competence.${h.level}`)}</span>
                      <span className="ca-mono ca-faint">{formatDate(h.at, lang)}</span>
                    </li>
                  ))}
                </ol>
                <div className="ca-row-wrap" style={{ justifyContent: 'flex-end' }}>
                  {sk.reviewsPassed ? <Tag icon="sync">{t('stats.skills.reviews', { n: sk.reviewsPassed })}</Tag> : null}
                  {sk.nextReviewAt ? <Tag>{t('tree.review', { when: formatRelative(sk.nextReviewAt, lang) })}</Tag> : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

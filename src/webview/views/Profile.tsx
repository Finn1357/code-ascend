/** Profile, settings, themes, runtime and data controls. */
import { useState } from 'react';
import { NEXUS_PERSONALITIES } from '../../core/storage/constants';
import { NEXUS_PERSONALITY_INFO } from '../../core/nexus/nexus';
import type { AppState } from '../../shared/viewModels';
import { send } from '../bridge';
import { Button, Card, SectionTitle, Segmented, Switch, Tag } from '../design/components';
import { Icon } from '../design/icons';
import { formatDate, useT } from '../i18n';
import { navigate } from '../store';
import { PageHead } from './common';

export function Profile({ app }: { app: AppState }) {
  const { t, lang } = useT();
  const prefs = app.preferences;
  const [callsign, setCallsign] = useState(app.profile?.callsign ?? '');
  const sp = app.progression.skillPoints;
  const runtime = app.runtime;

  return (
    <div>
      <PageHead kicker={app.progression.rank.title} title={t('profile.title')} />
      <div className="ca-grid">
        <Card className="ca-col-6">
          <SectionTitle>{t('profile.title')}</SectionTitle>
          <form
            className="ca-stack"
            onSubmit={(e) => {
              e.preventDefault();
              if (callsign.trim()) send({ type: 'profile.update', patch: { callsign: callsign.trim() } });
            }}
          >
            <label className="ca-label" htmlFor="profile-callsign" style={{ margin: 0 }}>
              {t('profile.callsign')}
            </label>
            <div className="ca-row">
              <input id="profile-callsign" className="ca-input" value={callsign} maxLength={24} onChange={(e) => setCallsign(e.target.value)} />
              <Button type="submit" disabled={!callsign.trim() || callsign.trim() === app.profile?.callsign}>
                {t('profile.save')}
              </Button>
            </div>
            {app.profile ? <span className="ca-muted" style={{ fontSize: 'var(--ca-fs-sm)' }}>{t('profile.member', { date: formatDate(app.profile.createdAt, lang) })}</span> : null}
          </form>
          <hr className="ca-divider" />
          <Switch checked={prefs.storyMode} onChange={(v) => send({ type: 'prefs.update', patch: { storyMode: v } })} label={t('settings.story')} description={t('settings.story.d')} />
          <Switch checked={prefs.nexusEnabled} onChange={(v) => send({ type: 'prefs.update', patch: { nexusEnabled: v } })} label={t('settings.nexusOn')} description={t('settings.nexusOn.d')} />
          <Switch checked={prefs.sound} onChange={(v) => send({ type: 'prefs.update', patch: { sound: v } })} label={t('settings.sound')} description={t('settings.sound.d')} />
          <Switch checked={prefs.showStreak} onChange={(v) => send({ type: 'prefs.update', patch: { showStreak: v } })} label={t('settings.streak')} description={t('settings.streak.d')} />
          <div className="ca-spread" style={{ padding: 'var(--ca-s-3) 0', borderBottom: '1px solid var(--ca-border)', flexWrap: 'wrap' }}>
            <span style={{ fontWeight: 600 }}>{t('settings.motion')}</span>
            <Segmented
              label={t('settings.motion')}
              value={prefs.motion}
              options={[
                { value: 'system', label: t('motion.system') },
                { value: 'reduce', label: t('motion.reduce') },
                { value: 'full', label: t('motion.full') },
              ]}
              onChange={(v) => send({ type: 'prefs.update', patch: { motion: v } })}
            />
          </div>
          <div className="ca-spread" style={{ padding: 'var(--ca-s-3) 0', flexWrap: 'wrap' }}>
            <span>
              <span style={{ fontWeight: 600, display: 'block' }}>{t('settings.language')}</span>
              <span className="ca-muted" style={{ fontSize: 'var(--ca-fs-sm)' }}>
                {t('settings.contentNote')}
              </span>
            </span>
            <Segmented
              label={t('settings.language')}
              value={prefs.uiLanguage}
              options={[
                { value: 'en', label: 'English' },
                { value: 'de', label: 'Deutsch' },
              ]}
              onChange={(v) => send({ type: 'prefs.update', patch: { uiLanguage: v } })}
            />
          </div>
        </Card>

        <Card className="ca-col-6">
          <SectionTitle>{t('ob.nexus')}</SectionTitle>
          <div className="ca-stack" role="radiogroup" aria-label={t('ob.nexus')}>
            {NEXUS_PERSONALITIES.map((p) => (
              <button
                key={p}
                type="button"
                role="radio"
                aria-checked={prefs.nexusPersonality === p}
                className="ca-choice"
                onClick={() => send({ type: 'prefs.update', patch: { nexusPersonality: p } })}
              >
                <span className="ca-choice__title">{NEXUS_PERSONALITY_INFO[p].title}</span>
                <span className="ca-choice__desc">{NEXUS_PERSONALITY_INFO[p].description}</span>
              </button>
            ))}
          </div>
          <hr className="ca-divider" />
          <div className="ca-row" style={{ alignItems: 'flex-start' }}>
            <Icon name="cpu" className="ca-accent-2" />
            <div>
              <strong>{t('ai.title')}</strong> <Tag>Phase 3</Tag>
              <p className="ca-muted" style={{ fontSize: 'var(--ca-fs-sm)', marginTop: 4 }}>
                {t('ai.text')}
              </p>
            </div>
          </div>
        </Card>

        <Card className="ca-col-12">
          <SectionTitle extra={`${t('home.sp')}: ${sp.available}`}>{t('settings.theme')}</SectionTitle>
          <div className="ca-theme-grid" role="radiogroup" aria-label={t('settings.theme')}>
            {app.themes.map((theme) => {
              const active = prefs.theme === theme.id;
              return (
                <div
                  key={theme.id}
                  className="ca-theme"
                  role="radio"
                  aria-checked={active}
                  aria-disabled={!theme.unlocked}
                  data-locked={!theme.unlocked}
                  tabIndex={0}
                  onClick={() => theme.unlocked && send({ type: 'prefs.update', patch: { theme: theme.id } })}
                  onKeyDown={(e) => {
                    if ((e.key === 'Enter' || e.key === ' ') && theme.unlocked) {
                      e.preventDefault();
                      send({ type: 'prefs.update', patch: { theme: theme.id } });
                    }
                  }}
                >
                  <div className="ca-swatch" aria-hidden>
                    {theme.swatch.map((c) => (
                      <span key={c} style={{ background: c }} />
                    ))}
                  </div>
                  <div className="ca-spread">
                    <strong>{theme.title}</strong>
                    {active ? <Tag tone="accent">{t('settings.theme.active')}</Tag> : !theme.unlocked ? <Icon name="lock" size={14} /> : null}
                  </div>
                  <span className="ca-muted" style={{ fontSize: 'var(--ca-fs-sm)' }}>
                    {theme.description}
                  </span>
                  {!theme.unlocked && theme.cost ? (
                    <Button
                      size="sm"
                      disabled={sp.available < theme.cost}
                      onClick={(e) => {
                        e.stopPropagation();
                        send({ type: 'theme.unlock', themeId: theme.id });
                      }}
                    >
                      {t('settings.theme.unlock', { n: theme.cost })}
                    </Button>
                  ) : null}
                  {!theme.unlocked && theme.unlockText ? <span className="ca-mono ca-faint" style={{ fontSize: 'var(--ca-fs-xs)' }}>{t('settings.theme.milestone', { text: theme.unlockText })}</span> : null}
                </div>
              );
            })}
          </div>
        </Card>

        <Card className="ca-col-6">
          <SectionTitle>{t('runtime.title')}</SectionTitle>
          <div className="ca-stack">
            {app.runtimes.map((r) => (
              <div className="ca-row" key={r.language ?? 'runtime'}>
                <Icon name={r.status === 'ready' ? 'check' : 'alert'} className={r.status === 'ready' ? 'ca-accent' : 'ca-warning'} />
                <span>
                  <strong>{r.title}</strong>{' '}
                  {r.status === 'ready'
                    ? t('runtime.ready', { version: r.version ?? '?', command: r.command ?? '' })
                    : r.status === 'checking' || r.status === 'unknown'
                      ? t('runtime.checking')
                      : r.message}
                </span>
              </div>
            ))}
            <span className="ca-mono ca-muted" style={{ fontSize: 'var(--ca-fs-xs)' }}>
              {t('runtime.sandbox', { mode: runtime.sandbox })}
            </span>
            <p className="ca-faint" style={{ fontSize: 'var(--ca-fs-sm)', margin: 0 }}>
              {t('runtime.settingsHint')}
            </p>
            <div>
              <Button size="sm" icon="sync" onClick={() => send({ type: 'runtime.recheck' })}>
                {t('runtime.recheck')}
              </Button>
            </div>
          </div>
        </Card>

        <Card className="ca-col-6">
          <SectionTitle>{t('data.title')}</SectionTitle>
          <p className="ca-muted">{t('data.desc')}</p>
          <div className="ca-row-wrap">
            <Button icon="download" onClick={() => send({ type: 'data.export' })}>
              {t('data.export')}
            </Button>
            <Button icon="upload" onClick={() => send({ type: 'data.import' })}>
              {t('data.import')}
            </Button>
            <Button variant="danger" icon="trash" onClick={() => send({ type: 'data.delete' })}>
              {t('data.delete')}
            </Button>
          </div>
          <hr className="ca-divider" />
          <Button variant="ghost" size="sm" icon="terminal" onClick={() => navigate('boot')}>
            {t('intro.replay')}
          </Button>
        </Card>
      </div>
    </div>
  );
}

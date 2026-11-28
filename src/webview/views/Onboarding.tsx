/** Profile creation → personalised path. */
import { useMemo, useState } from 'react';
import { LANGUAGE_INFO, LANGUAGES, type LanguageId } from '../../core/content/languages';
import { GOALS, INTERESTS, NEXUS_PERSONALITIES, type NexusPersonality } from '../../core/storage/constants';
import { NEXUS_PERSONALITY_INFO } from '../../core/nexus/nexus';
import type { OnboardingInput } from '../../shared/protocol';
import type { AppState } from '../../shared/viewModels';
import { send } from '../bridge';
import { Button, Card, Segmented, Switch, Tag } from '../design/components';
import { Icon } from '../design/icons';
import { useT } from '../i18n';

type Experience = OnboardingInput['experience'];
type Intensity = OnboardingInput['intensity'];

function Choice({ selected, title, desc, onClick, disabled, badge, multi }: { selected: boolean; title: string; desc?: string; onClick: () => void; disabled?: boolean; badge?: string; multi?: boolean }) {
  return (
    <button type="button" role={multi ? 'checkbox' : 'radio'} aria-checked={selected} className="ca-choice" onClick={onClick} disabled={disabled}>
      <span className="ca-choice__title">{title}</span>
      {desc ? <span className="ca-choice__desc">{desc}</span> : null}
      {badge ? (
        <span>
          <Tag>{badge}</Tag>
        </span>
      ) : null}
    </button>
  );
}

export function Onboarding({ app }: { app: AppState }) {
  const { t, lang } = useT();
  const [step, setStep] = useState(0);
  const [callsign, setCallsign] = useState('');
  const [experience, setExperience] = useState<Experience>('none');
  const [goals, setGoals] = useState<OnboardingInput['goals']>([]);
  const [intensity, setIntensity] = useState<Intensity>('focused');
  const [interests, setInterests] = useState<OnboardingInput['interests']>([]);
  const [storyMode, setStoryMode] = useState(true);
  const [nexus, setNexus] = useState<NexusPersonality>('operator');
  const [skip, setSkip] = useState<string[]>([]);
  const installed = new Set(app.packs.map((p) => p.language));
  const [primaryLanguage, setPrimaryLanguage] = useState<LanguageId>(installed.has('python') ? 'python' : (app.packs[0]?.language ?? 'python'));

  const experienced = experience === 'intermediate' || experience === 'advanced';
  const steps = ['callsign', 'experience', 'language', 'goals', 'intensity', 'interests', 'style', ...(experienced ? ['skip'] : []), 'summary'] as const;
  const current = steps[Math.min(step, steps.length - 1)]!;
  const pack = app.packs.find((p) => p.language === primaryLanguage) ?? app.packs[0];

  const summary = useMemo(() => {
    const modules = pack?.modules ?? [];
    const kept = modules.filter((m) => !skip.includes(`${m.packId}:${m.id}`));
    const minutes = kept.reduce((n, m) => n + m.items.reduce((k, i) => k + i.minutes, 0), 0);
    const daily = intensity === 'micro' ? 5 : intensity === 'deep' ? 45 : 15;
    return { start: kept[0]?.title ?? '—', hours: Math.max(1, Math.round(minutes / 60)), daily };
  }, [pack, skip, intensity]);

  const canNext = current !== 'callsign' || callsign.trim().length > 0;
  const toggle = <T,>(list: T[], value: T): T[] => (list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);

  const finish = () => {
    send({
      type: 'onboarding.complete',
      input: {
        callsign: callsign.trim().slice(0, 24),
        experience,
        primaryLanguage,
        goals,
        intensity,
        interests,
        uiLanguage: lang === 'de' ? 'de' : 'en',
        storyMode,
        nexusPersonality: nexus,
        skipModules: experienced ? skip : [],
      },
    });
  };

  const next = () => (current === 'summary' ? finish() : setStep((s) => s + 1));

  return (
    <main className="ca-onboarding ca-enter" id="main">
      <div className="ca-spread" style={{ marginBottom: 'var(--ca-s-4)' }}>
        <span className="ca-kicker">{t('ob.step', { n: step + 1, total: steps.length })}</span>
        <Segmented
          label={t('ob.uiLanguage')}
          value={lang === 'de' ? 'de' : 'en'}
          options={[
            { value: 'en', label: 'EN' },
            { value: 'de', label: 'DE' },
          ]}
          onChange={(v) => send({ type: 'prefs.update', patch: { uiLanguage: v } })}
        />
      </div>
      <div className="ca-steps" aria-hidden>
        {steps.map((s, i) => (
          <span key={s} data-done={i <= step} />
        ))}
      </div>

      <form
        key={current}
        className="ca-enter"
        onSubmit={(e) => {
          e.preventDefault();
          if (canNext) next();
        }}
      >
        {current === 'callsign' && (
          <>
            <h1 className="ca-onboarding__question">{t('ob.callsign.q')}</h1>
            <p className="ca-onboarding__help">{t('ob.callsign.help')}</p>
            <label className="ca-label" htmlFor="callsign">
              {t('ob.callsign.label')}
            </label>
            <input
              id="callsign"
              className="ca-input"
              style={{ fontSize: 'var(--ca-fs-xl)', maxWidth: 420 }}
              value={callsign}
              maxLength={24}
              autoFocus
              autoComplete="off"
              placeholder={t('ob.callsign.placeholder')}
              onChange={(e) => setCallsign(e.target.value)}
            />
          </>
        )}

        {current === 'experience' && (
          <>
            <h1 className="ca-onboarding__question">{t('ob.experience.q')}</h1>
            <p className="ca-onboarding__help">{t('ob.experience.help')}</p>
            <div className="ca-choice-grid" role="radiogroup" aria-label={t('ob.experience.q')}>
              {(['none', 'beginner', 'intermediate', 'advanced'] as const).map((e) => (
                <Choice key={e} selected={experience === e} title={t(`exp.${e}.t`)} desc={t(`exp.${e}.d`)} onClick={() => setExperience(e)} />
              ))}
            </div>
          </>
        )}

        {current === 'language' && (
          <>
            <h1 className="ca-onboarding__question">{t('ob.language.q')}</h1>
            <p className="ca-onboarding__help">{t('ob.language.help')}</p>
            <div className="ca-choice-grid" role="radiogroup" aria-label={t('ob.language.q')}>
              {LANGUAGES.map((l) => (
                <Choice
                  key={l}
                  selected={primaryLanguage === l}
                  title={LANGUAGE_INFO[l].title}
                  desc={t(`lang.${l}.d`)}
                  onClick={() => {
                    setPrimaryLanguage(l);
                    setSkip([]);
                  }}
                  disabled={!installed.has(l)}
                  {...(installed.has(l) ? {} : { badge: t('lang.soon') })}
                />
              ))}            </div>
          </>
        )}

        {current === 'goals' && (
          <>
            <h1 className="ca-onboarding__question">{t('ob.goals.q')}</h1>
            <p className="ca-onboarding__help">{t('ob.goals.help')}</p>
            <div className="ca-choice-grid" role="group" aria-label={t('ob.goals.q')}>
              {GOALS.map((g) => (
                <Choice key={g} multi selected={goals.includes(g)} title={t(`goal.${g}`)} onClick={() => setGoals(toggle(goals, g))} />
              ))}
            </div>
          </>
        )}

        {current === 'intensity' && (
          <>
            <h1 className="ca-onboarding__question">{t('ob.intensity.q')}</h1>
            <p className="ca-onboarding__help">{t('ob.intensity.help')}</p>
            <div className="ca-choice-grid" role="radiogroup" aria-label={t('ob.intensity.q')}>
              {(['micro', 'focused', 'deep'] as const).map((i) => (
                <Choice key={i} selected={intensity === i} title={t(`intensity.${i}.t`)} desc={t(`intensity.${i}.d`)} onClick={() => setIntensity(i)} />
              ))}
            </div>
          </>
        )}

        {current === 'interests' && (
          <>
            <h1 className="ca-onboarding__question">{t('ob.interests.q')}</h1>
            <p className="ca-onboarding__help">{t('ob.interests.help')}</p>
            <div className="ca-choice-grid" role="group" aria-label={t('ob.interests.q')}>
              {INTERESTS.map((i) => (
                <Choice key={i} multi selected={interests.includes(i)} title={t(`interest.${i}`)} onClick={() => setInterests(toggle(interests, i))} />
              ))}
            </div>
          </>
        )}

        {current === 'style' && (
          <>
            <h1 className="ca-onboarding__question">{t('ob.style.q')}</h1>
            <p className="ca-onboarding__help">{t('ob.style.help')}</p>
            <div style={{ maxWidth: 560 }}>
              <Switch checked={storyMode} onChange={setStoryMode} label={t('ob.story')} description={t('ob.story.d')} />
            </div>
            <h2 className="ca-label" style={{ marginTop: 'var(--ca-s-6)' }}>
              {t('ob.nexus')}
            </h2>
            <div className="ca-choice-grid" role="radiogroup" aria-label={t('ob.nexus')}>
              {NEXUS_PERSONALITIES.map((p) => (
                <Choice key={p} selected={nexus === p} title={NEXUS_PERSONALITY_INFO[p].title} desc={NEXUS_PERSONALITY_INFO[p].description} onClick={() => setNexus(p)} />
              ))}
            </div>
          </>
        )}

        {current === 'skip' && (
          <>
            <h1 className="ca-onboarding__question">{t('ob.skip.q')}</h1>
            <p className="ca-onboarding__help">{t('ob.skip.help')}</p>
            <div className="ca-choice-grid" role="group" aria-label={t('ob.skip.q')}>
              {(pack?.modules ?? [])
                .filter((m) => !m.items.some((i) => i.type === 'boss' || i.type === 'project'))
                .map((m) => {
                  const key = `${m.packId}:${m.id}`;
                  return <Choice key={key} multi selected={skip.includes(key)} title={m.title} desc={m.summary} onClick={() => setSkip(toggle(skip, key))} />;
                })}
            </div>
            {skip.length === 0 ? <p className="ca-muted" style={{ marginTop: 'var(--ca-s-3)' }}>{t('ob.skip.none')}</p> : null}
          </>
        )}

        {current === 'summary' && (
          <>
            <h1 className="ca-onboarding__question">{t('ob.summary.q')}</h1>
            <p className="ca-onboarding__help">{t('ob.summary.help')}</p>
            <Card variant="hero">
              <div className="ca-stat-grid">
                <div className="ca-stat">
                  <span className="ca-stat__label">{t('summary.path')}</span>
                  <span style={{ fontWeight: 700 }}>{pack?.title}</span>
                </div>
                <div className="ca-stat">
                  <span className="ca-stat__label">{t('summary.start')}</span>
                  <span style={{ fontWeight: 700 }}>{summary.start}</span>
                </div>
                <div className="ca-stat">
                  <span className="ca-stat__label">{t('summary.remaining')}</span>
                  <span className="ca-stat__value">{t('summary.hours', { n: summary.hours })}</span>
                </div>
                <div className="ca-stat">
                  <span className="ca-stat__label">{t('summary.daily')}</span>
                  <span className="ca-stat__value">{t('summary.dailyValue', { n: summary.daily })}</span>
                </div>
              </div>
              <p className="ca-muted" style={{ marginTop: 'var(--ca-s-4)', marginBottom: 0 }}>
                <Icon name="shield" size={14} /> {t('summary.note')}
              </p>
            </Card>
          </>
        )}

        <div className="ca-onboarding__footer">
          <Button variant="ghost" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0} icon="chevron-left">
            {t('ob.back')}
          </Button>
          <Button variant="primary" size="lg" type="submit" disabled={!canNext} icon={current === 'summary' ? 'bolt' : 'chevron-right'}>
            {current === 'summary' ? t('ob.finish') : t('ob.next')}
          </Button>
        </div>
      </form>
    </main>
  );
}

/** App shell: theme/motion application, routing, navigation, overlays, easter eggs. */
import { useEffect, useRef, useState } from 'react';
import { send } from './bridge';
import { ProgressBar } from './design/components';
import { Icon } from './design/icons';
import { useT } from './i18n';
import { setSoundEnabled } from './sound';
import { navigate, useStore } from './store';
import { Achievements } from './views/Achievements';
import { Boot } from './views/Boot';
import { ChallengeView } from './views/ChallengeView';
import { CommandCenter } from './views/CommandCenter';
import { LessonView } from './views/LessonView';
import { Modes } from './views/Modes';
import { Stats } from './views/Stats';
import { Onboarding } from './views/Onboarding';
import { NexusBubble, RewardOverlay, Toasts } from './views/Overlays';
import { PathView } from './views/PathView';
import { Profile } from './views/Profile';
import { Review } from './views/Review';
import { Sandbox } from './views/Sandbox';
import { Sidebar } from './views/Sidebar';
import { SkillTree } from './views/SkillTree';

const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
const NAV = [
  { route: 'home', key: 'nav.home', icon: 'home' },
  { route: 'path', key: 'nav.path', icon: 'map' },
  { route: 'tree', key: 'nav.tree', icon: 'tree' },
  { route: 'modes', key: 'nav.modes', icon: 'bolt' },
  { route: 'achievements', key: 'nav.achievements', icon: 'trophy' },
  { route: 'profile', key: 'nav.profile', icon: 'user' },
] as const;

function usePrefersReducedMotion(): boolean {
  const [reduce, setReduce] = useState(() => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return;
    const on = () => setReduce(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return reduce;
}

export function App({ mode }: { mode: 'panel' | 'sidebar' }) {
  const app = useStore((s) => s.app);
  const route = useStore((s) => s.route);
  const { t, lang } = useT();
  const systemReduce = usePrefersReducedMotion();
  const logoClicks = useRef(0);
  const konami = useRef(0);

  const prefs = app?.preferences;
  const reduce = prefs ? prefs.motion === 'reduce' || (prefs.motion === 'system' && systemReduce) : systemReduce;

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = prefs?.theme ?? 'void';
    root.dataset.motion = reduce ? 'reduce' : 'full';
    root.lang = lang;
    setSoundEnabled(!!prefs?.sound);
  }, [prefs?.theme, prefs?.sound, reduce, lang]);

  useEffect(() => {
    if (app?.profile && (route === 'onboarding' || route === 'sidebar')) navigate('home');
  }, [app?.profile, route]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      const expected = KONAMI[konami.current];
      if (e.key.toLowerCase() === expected?.toLowerCase()) {
        konami.current++;
        if (konami.current === KONAMI.length) {
          konami.current = 0;
          send({ type: 'easterEgg', eggId: 'konami' });
          document.documentElement.animate?.([{ filter: 'hue-rotate(0deg)' }, { filter: 'hue-rotate(360deg)' }], { duration: reduce ? 1 : 1200 });
        }
      } else konami.current = e.key === 'ArrowUp' ? 1 : 0;
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [reduce]);

  if (!app) return <div className="ca-loading">{t('common.loading')}</div>;

  if (mode === 'sidebar') {
    return (
      <>
        <div className="ca-backdrop" aria-hidden />
        <Sidebar app={app} />
      </>
    );
  }

  if (!app.profile || route === 'boot') {
    const showBoot = route === 'boot' || (!app.preferences.introSeen && route !== 'onboarding');
    return (
      <>
        <div className="ca-backdrop" aria-hidden />
        {showBoot ? (
          <Boot
            reducedMotion={reduce}
            onDone={() => {
              if (!app.preferences.introSeen) send({ type: 'intro.seen' });
              navigate(app.profile ? 'home' : 'onboarding');
            }}
          />
        ) : (
          <Onboarding app={app} />
        )}
        <Toasts />
      </>
    );
  }

  const [base, rest] = route.split('/', 2) as [string, string | undefined];
  const [section, anchor] = (base ?? 'home').split('#') as [string, string | undefined];
  const fullRest = route.includes('/') ? route.slice(route.indexOf('/') + 1) : rest;
  const pr = app.progression;

  let view;
  switch (section) {
    case 'path':
      view = <PathView app={app} {...(anchor ? { anchor } : {})} />;
      break;
    case 'lesson':
      view = fullRest ? <LessonView lessonId={fullRest} /> : null;
      break;
    case 'challenge':
      view = fullRest ? <ChallengeView challengeId={fullRest} app={app} /> : null;
      break;
    case 'tree':
      view = <SkillTree app={app} />;
      break;
    case 'achievements':
      view = <Achievements app={app} />;
      break;
    case 'modes':
      view = <Modes app={app} />;
      break;
    case 'stats':
      view = <Stats app={app} />;
      break;
    case 'profile':
      view = <Profile app={app} />;
      break;
    case 'review':
      view = <Review />;
      break;
    case 'sandbox':
      view = <Sandbox app={app} {...(fullRest ? { language: fullRest } : {})} />;
      break;
    default:
      view = <CommandCenter app={app} />;
  }
  const activeNav = section === 'lesson' || section === 'challenge' ? 'path' : section === 'review' || section === 'sandbox' || section === 'stats' ? 'home' : section;

  return (
    <div className="ca-app">
      <div className="ca-backdrop" aria-hidden />
      <a className="ca-skip-link" href="#main">
        {t('nav.skip')}
      </a>
      <header className="ca-header">
        <button
          type="button"
          className="ca-logo"
          aria-label="CODE//ASCEND"
          onClick={() => {
            logoClicks.current++;
            if (logoClicks.current === 7) send({ type: 'easterEgg', eggId: 'logo' });
            navigate('home');
          }}
        >
          CODE<span className="ca-logo__slash">//</span>ASCEND
        </button>
        <nav className="ca-nav" aria-label={t('nav.main')}>
          {NAV.map((item) => (
            <button key={item.route} type="button" aria-current={activeNav === item.route ? 'page' : undefined} onClick={() => navigate(item.route)}>
              {t(item.key)}
            </button>
          ))}
        </nav>
        <div className="ca-header__meta">
          <div className="ca-header__level" title={`${pr.xp} XP`}>
            <div className="ca-header__level-text">
              <span>
                {t('common.lv')} {pr.level} · {pr.rank.title}
              </span>
              <span>
                {pr.xpIntoLevel}/{pr.xpForNext}
              </span>
            </div>
            <ProgressBar value={pr.xpIntoLevel} max={pr.xpForNext} label={`XP ${pr.xpIntoLevel}/${pr.xpForNext}`} />
          </div>
          <button
            type="button"
            className="ca-icon-btn"
            aria-label={t('settings.nexusOn')}
            aria-pressed={app.preferences.nexusEnabled}
            title={t('settings.nexusOn')}
            onClick={() => send({ type: 'prefs.update', patch: { nexusEnabled: !app.preferences.nexusEnabled } })}
          >
            <Icon name={app.preferences.nexusEnabled ? 'cpu' : 'eye-off'} size={16} />
          </button>
        </div>
      </header>
      <main className="ca-main" id="main" tabIndex={-1} key={route}>
        <div className="ca-enter">{view}</div>
      </main>
      {app.preferences.nexusEnabled ? <NexusBubble /> : null}
      <RewardOverlay />
      <Toasts />
    </div>
  );
}

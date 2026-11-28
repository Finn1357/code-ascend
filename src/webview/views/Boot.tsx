/** Cinematic, skippable boot sequence. Reduced motion shows all lines instantly. */
import { useEffect, useRef, useState } from 'react';
import { Button, GlitchText, Kbd } from '../design/components';
import { useT } from '../i18n';
import { playSound } from '../sound';

const LINES = ['SYSTEM INITIALIZING...', 'DEVELOPER PROFILE DETECTED.', 'KNOWLEDGE BASE: EMPTY.', 'POTENTIAL: UNLIMITED.'];
const FINAL = 'WELCOME TO CODE//ASCEND.';

export function Boot({ reducedMotion, onDone }: { reducedMotion: boolean; onDone: () => void }) {
  const { t } = useT();
  const [lineIndex, setLineIndex] = useState(reducedMotion ? LINES.length + 1 : 0);
  const [chars, setChars] = useState(0);
  const done = lineIndex > LINES.length;
  const finished = useRef(false);

  const finish = () => {
    if (finished.current) return;
    finished.current = true;
    onDone();
  };

  useEffect(() => {
    playSound('boot');
  }, []);

  useEffect(() => {
    if (done) return;
    const current = lineIndex < LINES.length ? LINES[lineIndex]! : FINAL;
    if (chars < current.length) {
      const id = window.setTimeout(() => setChars((c) => c + 1), lineIndex === LINES.length ? 55 : 28);
      return () => window.clearTimeout(id);
    }
    const id = window.setTimeout(() => {
      setLineIndex((i) => i + 1);
      setChars(0);
    }, lineIndex === LINES.length ? 400 : 520);
    return () => window.clearTimeout(id);
  }, [chars, lineIndex, done]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || done) {
        e.preventDefault();
        finish();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="ca-boot" onClick={() => done && finish()} role="presentation">
      <div className="ca-boot__lines" aria-live="polite">
        {LINES.map((line, i) => {
          if (i > lineIndex) return null;
          const text = i === lineIndex ? line.slice(0, chars) : line;
          return (
            <div key={line} className={`ca-boot__line ${i === lineIndex ? 'ca-cursor' : ''}`}>
              <span className="ca-accent">&gt; </span>
              <span className={i === 3 && i < lineIndex ? 'ca-accent' : i === 2 && i < lineIndex ? 'ca-accent-3' : ''}>{text}</span>
            </div>
          );
        })}
        {lineIndex >= LINES.length ? (
          <div className="ca-boot__line ca-boot__line--final ca-enter">
            {done ? <GlitchText text={FINAL} /> : <span className="ca-cursor">{FINAL.slice(0, chars)}</span>}
            {done ? <div className="ca-boot__tagline">{t('boot.tagline')}</div> : null}
          </div>
        ) : null}
        {done ? (
          <div className="ca-enter" style={{ marginTop: 'var(--ca-s-7)' }}>
            <Button variant="primary" size="lg" icon="chevron-right" onClick={finish} autoFocus>
              {t('boot.continue')}
            </Button>
          </div>
        ) : null}
      </div>
      {!done ? (
        <div className="ca-boot__skip">
          <Button variant="ghost" size="sm" onClick={finish}>
            {t('boot.skip')} <Kbd>Esc</Kbd>
          </Button>
        </div>
      ) : null}
    </div>
  );
}

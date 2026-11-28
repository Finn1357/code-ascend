import { useState } from 'react';
import { isLanguage, LANGUAGE_INFO, type LanguageId } from '../../core/content/languages';
import type { AppState } from '../../shared/viewModels';
import { send } from '../bridge';
import { Button, Card, Segmented } from '../design/components';
import { useT } from '../i18n';
import { navigate, useStore } from '../store';
import { RunOutput } from './LessonView';
import { PageHead } from './common';

export function Sandbox({ app, language: routeLanguage }: { app: AppState; language?: string }) {
  const { t } = useT();
  const installed = app.runtimes.map((r) => r.language).filter((l): l is LanguageId => !!l);
  const language: LanguageId = routeLanguage && isLanguage(routeLanguage) ? routeLanguage : app.path.language;
  const output = useStore((s) => s.runOutputs[`sandbox:${language}`]);
  const busy = useStore((s) => s.busy.busy);
  const [stdin, setStdin] = useState('');
  return (
    <div className="ca-reading">
      <PageHead kicker="Sandbox Mode" title={t('sandbox.title')}>
        {installed.length > 1 ? (
          <Segmented
            label={t('sandbox.language')}
            value={language}
            options={installed.map((l) => ({ value: l, label: LANGUAGE_INFO[l].title }))}
            onChange={(l) => navigate(`sandbox/${l}`)}
          />
        ) : null}
      </PageHead>
      <Card>
        <p className="ca-muted">{t('sandbox.desc')}</p>
        <label className="ca-label" htmlFor="sandbox-stdin">
          {t('ch.stdin')}
        </label>
        <textarea id="sandbox-stdin" className="ca-textarea" rows={3} value={stdin} onChange={(e) => setStdin(e.target.value)} />
        <div className="ca-row-wrap" style={{ marginTop: 'var(--ca-s-3)' }}>
          <Button variant="primary" icon="play" loading={busy} disabled={busy} onClick={() => send({ type: 'code.run', target: { kind: 'sandbox', language, stdin } })}>
            {t('sandbox.run')}
          </Button>
          <Button icon="code" onClick={() => send({ type: 'sandbox.open', language })}>
            {t('sandbox.open', { file: `sandbox${LANGUAGE_INFO[language].extension}` })}
          </Button>
        </div>
        {output ? (
          <div className="ca-terminal" style={{ marginTop: 'var(--ca-s-4)' }}>
            <RunOutput output={output} />
          </div>
        ) : null}
      </Card>
    </div>
  );
}

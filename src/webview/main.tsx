import '@fontsource-variable/space-grotesk';
import '@fontsource-variable/jetbrains-mono';
import './design/tokens.css';
import './design/themes.css';
import './design/base.css';
import './design/components.css';
import './design/views.css';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { createVsCodeBridge, setBridge, type Bridge } from './bridge';
import { handleHostMessage, setState } from './store';

declare const __ASCEND_PREVIEW__: boolean;

async function start(): Promise<void> {
  let bridge: Bridge;
  if (__ASCEND_PREVIEW__) {
    const { createPreviewBridge } = await import('./preview/previewHost');
    bridge = await createPreviewBridge();
  } else {
    bridge = createVsCodeBridge();
  }
  setBridge(bridge);
  const mode = document.body.dataset.mode === 'sidebar' ? 'sidebar' : 'panel';
  const saved = bridge.getState<{ route?: string }>();
  const initial = document.body.dataset.route;
  setState({ route: saved?.route && initial === 'home' ? saved.route : initial || 'home' });
  bridge.subscribe(handleHostMessage);
  const root = document.getElementById('root');
  if (root) createRoot(root).render(<App mode={mode} />);
  bridge.post({ type: 'ready' });
}

void start();

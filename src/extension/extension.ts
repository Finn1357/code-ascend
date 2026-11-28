/**
 * CODE//ASCEND — extension entry point (composition root).
 * Activation stays cheap: content packs load on first use.
 */
import * as vscode from 'vscode';
import { LANGUAGE_INFO, LANGUAGES } from '../core/content/languages';
import { AppController } from './appController';
import { PANEL_VIEW_TYPE, SIDEBAR_VIEW_ID } from './webviewHost';

let controller: AppController | undefined;

export interface CodeAscendApi {
  /** Exposed for integration tests. */
  controller: AppController;
}

export async function activate(context: vscode.ExtensionContext): Promise<CodeAscendApi> {
  const app = new AppController(context);
  controller = app;
  await app.init();

  const command = (id: string, fn: (...args: unknown[]) => unknown) =>
    vscode.commands.registerCommand(id, async (...args: unknown[]) => {
      try {
        await fn(...args);
      } catch (err) {
        console.error(`[CODE//ASCEND] ${id} failed`, err);
        void vscode.window.showErrorMessage(`CODE//ASCEND: ${(err as Error).message}`);
      }
    });

  context.subscriptions.push(
    app,
    vscode.window.registerWebviewViewProvider(SIDEBAR_VIEW_ID, app.sidebar),
    vscode.window.registerWebviewPanelSerializer(PANEL_VIEW_TYPE, {
      async deserializeWebviewPanel(panel: vscode.WebviewPanel) {
        app.panel.attach(panel, 'home');
      },
    }),
    command('codeAscend.openCommandCenter', () => app.panel.show('home')),
    command('codeAscend.openSkillTree', () => app.panel.show('tree')),
    command('codeAscend.replayIntro', () => app.panel.show('boot')),
    command('codeAscend.openSandbox', () => app.openSandbox()),
    command('codeAscend.runTests', async () => {
      const id = app.workspace.activeChallengeId();
      if (!id) {
        void vscode.window.showInformationMessage('Open a CODE//ASCEND mission file to run its tests.');
        return;
      }
      if (!app.panel.isOpen) app.panel.revealBeside();
      app.panel.post({ type: 'navigate', route: `challenge/${id}` });
      await app.runTests(id);
    }),
    command('codeAscend.runFile', () => app.runActiveFile()),
    command('codeAscend.exportProgress', () => app.exportProgress()),
    command('codeAscend.importProgress', () => app.importProgress()),
    command('codeAscend.deleteAllData', () => app.deleteAllData()),
    command('codeAscend.recheckRuntime', async () => {
      app.runtime.invalidate();
      await app.runtime.detectAll(LANGUAGES, true);
      const lines = LANGUAGES.map((language) => {
        const status = app.runtime.status(language);
        const title = LANGUAGE_INFO[language].title;
        return status.status === 'ready' ? `${title} ${status.version} (${status.command})` : `${title}: ${status.message ?? status.status}`;
      });
      void vscode.window.showInformationMessage(`CODE//ASCEND runtimes — ${lines.join(' · ')}`);
    }),
  );

  return { controller: app };
}

export function deactivate(): void {
  controller = undefined;
}

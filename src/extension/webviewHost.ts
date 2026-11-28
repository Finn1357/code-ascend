/**
 * Hosts the React bundle in the Command Center panel and in the sidebar view.
 * Strict CSP with a per-load nonce; only bundled resources may load.
 */
import * as vscode from 'vscode';
import crypto from 'node:crypto';
import type { HostMessage } from '../shared/protocol';

export const PANEL_VIEW_TYPE = 'codeAscend.commandCenter';
export const SIDEBAR_VIEW_ID = 'codeAscend.sidebar';

export interface WebviewTarget {
  readonly id: string;
  post(message: HostMessage): void;
}

export type MessageHandler = (message: unknown, from: WebviewTarget) => void;

export function webviewOptions(extensionUri: vscode.Uri): vscode.WebviewOptions {
  return {
    enableScripts: true,
    enableCommandUris: false,
    localResourceRoots: [vscode.Uri.joinPath(extensionUri, 'dist', 'webview'), vscode.Uri.joinPath(extensionUri, 'media')],
  };
}

export function renderHtml(webview: vscode.Webview, extensionUri: vscode.Uri, mode: 'panel' | 'sidebar', initialRoute: string): string {
  const nonce = crypto.randomBytes(16).toString('base64');
  const asset = (file: string) => webview.asWebviewUri(vscode.Uri.joinPath(extensionUri, 'dist', 'webview', 'assets', file)).toString();
  const csp = [
    "default-src 'none'",
    `img-src ${webview.cspSource} data:`,
    `style-src ${webview.cspSource}`,
    `font-src ${webview.cspSource}`,
    `script-src 'nonce-${nonce}'`,
  ].join('; ');
  const route = initialRoute.replace(/[^a-z0-9:/._-]/gi, '');
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<link rel="stylesheet" href="${asset('index.css')}">
<title>CODE//ASCEND</title>
</head>
<body data-mode="${mode}" data-route="${route}">
<div id="root"></div>
<script nonce="${nonce}" type="module" src="${asset('index.js')}"></script>
</body>
</html>`;
}

export class CommandCenterPanel implements WebviewTarget {
  readonly id = 'panel';
  private panel: vscode.WebviewPanel | undefined;
  private readonly disposables: vscode.Disposable[] = [];
  private pendingRoute: string | undefined;

  constructor(
    private readonly extensionUri: vscode.Uri,
    private readonly onMessage: MessageHandler,
  ) {}

  get isOpen(): boolean {
    return !!this.panel;
  }

  show(route?: string, column: vscode.ViewColumn = vscode.ViewColumn.Active, preserveFocus = false): void {
    if (this.panel) {
      this.panel.reveal(column, preserveFocus);
      if (route) this.post({ type: 'navigate', route });
      return;
    }
    const panel = vscode.window.createWebviewPanel(
      PANEL_VIEW_TYPE,
      'CODE//ASCEND',
      { viewColumn: column, preserveFocus },
      { ...webviewOptions(this.extensionUri), retainContextWhenHidden: true },
    );
    this.attach(panel, route ?? 'home');
  }

  /** Moves the panel beside the editor (used when a mission file opens). */
  revealBeside(): void {
    if (this.panel) this.panel.reveal(vscode.ViewColumn.Two, true);
    else this.show(undefined, vscode.ViewColumn.Two, true);
  }

  attach(panel: vscode.WebviewPanel, route: string): void {
    this.panel = panel;
    panel.iconPath = vscode.Uri.joinPath(this.extensionUri, 'media', 'activity.svg');
    panel.webview.options = webviewOptions(this.extensionUri);
    panel.webview.html = renderHtml(panel.webview, this.extensionUri, 'panel', route);
    this.pendingRoute = undefined;
    this.disposables.push(
      panel.webview.onDidReceiveMessage((msg) => this.onMessage(msg, this)),
      panel.onDidDispose(() => {
        this.panel = undefined;
        while (this.disposables.length) this.disposables.pop()?.dispose();
      }),
    );
  }

  post(message: HostMessage): void {
    void this.panel?.webview.postMessage(message);
  }

  dispose(): void {
    this.panel?.dispose();
    void this.pendingRoute;
  }
}

export class SidebarProvider implements vscode.WebviewViewProvider, WebviewTarget {
  readonly id = 'sidebar';
  private view: vscode.WebviewView | undefined;

  constructor(
    private readonly extensionUri: vscode.Uri,
    private readonly onMessage: MessageHandler,
  ) {}

  resolveWebviewView(view: vscode.WebviewView): void {
    this.view = view;
    view.webview.options = webviewOptions(this.extensionUri);
    view.webview.html = renderHtml(view.webview, this.extensionUri, 'sidebar', 'sidebar');
    view.webview.onDidReceiveMessage((msg) => this.onMessage(msg, this));
    view.onDidDispose(() => {
      this.view = undefined;
    });
  }

  post(message: HostMessage): void {
    void this.view?.webview.postMessage(message);
  }
}

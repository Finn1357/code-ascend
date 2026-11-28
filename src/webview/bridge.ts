/**
 * Thin wrapper over the VS Code webview API. In browser preview mode a mock host is injected instead.
 */
import type { ClientMessage, HostMessage } from '../shared/protocol';

interface VsCodeApi {
  postMessage(message: unknown): void;
  getState(): unknown;
  setState(state: unknown): void;
}

declare function acquireVsCodeApi(): VsCodeApi;

export interface Bridge {
  post(message: ClientMessage): void;
  subscribe(listener: (message: HostMessage) => void): () => void;
  getState<T>(): T | undefined;
  setState(state: unknown): void;
}

export function createVsCodeBridge(): Bridge {
  const api = acquireVsCodeApi();
  return {
    post: (message) => api.postMessage(message),
    subscribe: (listener) => {
      const handler = (event: MessageEvent) => {
        const data = event.data as HostMessage | undefined;
        if (data && typeof data === 'object' && typeof data.type === 'string') listener(data);
      };
      window.addEventListener('message', handler);
      return () => window.removeEventListener('message', handler);
    },
    getState: <T,>() => (api.getState() as T | undefined) ?? undefined,
    setState: (state) => api.setState(state),
  };
}

let current: Bridge | undefined;

export function setBridge(bridge: Bridge): void {
  current = bridge;
}

export function bridge(): Bridge {
  if (!current) throw new Error('bridge not initialised');
  return current;
}

export function send(message: ClientMessage): void {
  bridge().post(message);
}

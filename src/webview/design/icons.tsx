/** In-house 24px stroke icon set. Decorative by default (aria-hidden). */
import type { ReactElement } from 'react';

const P: Record<string, ReactElement> = {
  terminal: <path d="M4 5h16v14H4zM7 9l3 3-3 3M12 15h5" />,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  bug: <path d="M9 7a3 3 0 016 0M8 9h8v5a4 4 0 01-8 0zM4 11h4M16 11h4M4 17l4-2M20 17l-4-2M12 9v9" />,
  loop: <path d="M17 7H8a4 4 0 000 8h1M7 17h9a4 4 0 000-8h-1M15 4l3 3-3 3M9 20l-3-3 3-3" />,
  shield: <path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6zM9 12l2 2 4-4" />,
  'eye-off': <path d="M3 3l18 18M10.6 6.1A9.8 9.8 0 0112 6c5 0 8.5 4 9.5 6-.4.9-1.2 2.1-2.3 3.2M6.2 7.6C4.3 8.9 3 10.7 2.5 12c1 2 4.5 6 9.5 6 1.6 0 3-.4 4.3-1M9.9 9.9a3 3 0 004.2 4.2" />,
  broom: <path d="M14 4l6 6M17 7l-6 6M11 13l-5 1-3 6 6-3 1-5M8 17l-2-2" />,
  skull: <path d="M12 3a7 7 0 00-7 7v3l2 2v3h10v-3l2-2v-3a7 7 0 00-7-7zM9 11h.01M15 11h.01M10 18v2M14 18v2M11 14h2" />,
  blueprint: <path d="M4 4h16v16H4zM4 9h16M9 9v11M13 13h4M13 16h4" />,
  crown: <path d="M4 17l-1-9 5 4 4-7 4 7 5-4-1 9zM4 20h16" />,
  sunrise: <path d="M4 18h16M6 14a6 6 0 0112 0M12 4v4M5.5 7.5L7 9M18.5 7.5L17 9M2 14h2M20 14h2" />,
  flame: <path d="M12 3c1 3 5 5 5 10a5 5 0 01-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3 0-3-1-5 1-8.5z" />,
  book: <path d="M5 4h10a3 3 0 013 3v13H8a3 3 0 01-3-3zM5 17a3 3 0 013-3h10" />,
  eye: <path d="M2.5 12C4 9 7.5 6 12 6s8 3 9.5 6c-1.5 3-5 6-9.5 6s-8-3-9.5-6zM12 15a3 3 0 100-6 3 3 0 000 6z" />,
  sync: <path d="M20 11a8 8 0 00-14.5-4.5L4 8M4 4v4h4M4 13a8 8 0 0014.5 4.5L20 16M20 20v-4h-4" />,
  star: <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" />,
  bolt: <path d="M13 3L5 14h6l-1 7 8-11h-6z" />,
  globe: <path d="M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c2.5 2.5 3.5 6 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-6-3.5-9s1-6.5 3.5-9z" />,
  branch: <path d="M6 3v12M6 15a3 3 0 103 3M6 15a3 3 0 013 3M18 9a3 3 0 10-3-3M18 9c0 5-9 4-9 9" />,
  planet: <path d="M12 6a6 6 0 100 12 6 6 0 000-12zM3 15c2 2 10 1 15-2s5-6 3-7.5" />,
  gamepad: <path d="M6 8h12a4 4 0 014 4v2a3 3 0 01-5.4 1.8L15 14H9l-1.6 1.8A3 3 0 012 14v-2a4 4 0 014-4zM7 11v3M5.5 12.5h3M15 12h.01M17.5 11h.01" />,
  lotus: <path d="M12 20c-4 0-8-2-9-6 3 0 5 1 6 2-1-3 0-7 3-10 3 3 4 7 3 10 1-1 3-2 6-2-1 4-5 6-9 6z" />,
  cursor: <path d="M5 3l14 7-6 2-2 6zM13 12l6 6" />,
  node: <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" />,
  play: <path d="M7 4.5v15L19 12z" />,
  stop: <path d="M6 6h12v12H6z" />,
  lock: <path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 017 0v3M12 15v2" />,
  hint: <path d="M9 18h6M10 21h4M12 3a6 6 0 00-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0012 3z" />,
  tree: <path d="M12 3v18M12 8l-6 4M12 8l6 4M6 12v4M18 12v4M12 13l-3 3M12 13l3 3" />,
  trophy: <path d="M8 4h8v5a4 4 0 01-8 0zM8 6H5a3 3 0 003 4M16 6h3a3 3 0 01-3 4M12 13v4M8 20h8M9.5 17h5" />,
  user: <path d="M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c1-4 4-6 8-6s7 2 8 6" />,
  home: <path d="M3 11l9-7 9 7M5 10v10h14V10M10 20v-6h4v6" />,
  map: <path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14" />,
  x: <path d="M6 6l12 12M18 6L6 18" />,
  'chevron-left': <path d="M15 5l-7 7 7 7" />,
  'chevron-right': <path d="M9 5l7 7-7 7" />,
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  target: <path d="M12 3a9 9 0 100 18 9 9 0 000-18zM12 8a4 4 0 100 8 4 4 0 000-8zM12 12h.01" />,
  cpu: <path d="M7 7h10v10H7zM10 10h4v4h-4zM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4" />,
  code: <path d="M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16" />,
  download: <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />,
  upload: <path d="M12 20V9M7 14l5-5 5 5M5 4h14" />,
  trash: <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6" />,
  sparkle: <path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM19 3v3M17.5 4.5h3" />,
  quiz: <path d="M9.5 9a2.5 2.5 0 115 .5c0 1.5-2.5 2-2.5 3.5M12 17h.01M12 3a9 9 0 100 18 9 9 0 000-18z" />,
  external: <path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6" />,
  flask: <path d="M9 3h6M10 3v6L4.5 18.5A1.7 1.7 0 006 21h12a1.7 1.7 0 001.5-2.5L14 9V3M7 15h10" />,
  alert: <path d="M12 3l10 18H2zM12 10v5M12 18h.01" />,
  variable: <path d="M4 7c2-2 3 0 3 2v6c0 2 1 4 3 2M14 9l6 6M20 9l-6 6" />,
  string: <path d="M7 7c-2 0-3 1.5-3 4h3v4H4M17 7c-2 0-3 1.5-3 4h3v4h-3" />,
  decision: <path d="M12 3l9 9-9 9-9-9zM12 8v4M12 15h.01" />,
  list: <path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" />,
  function: <path d="M15 4h-2a3 3 0 00-3 3v13M7 10h7M15 13l4 5M19 13l-4 5" />,
  dict: <path d="M8 4c-2 0-2 2-2 4s-2 4-2 4 2 2 2 4 0 4 2 4M16 4c2 0 2 2 2 4s2 4 2 4-2 2-2 4 0 4-2 4M10 12h4" />,
  filter: <path d="M3 5h18l-7 8v6l-4 2v-8z" />,
  chart: <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />,
  cube: <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12v9M12 12L4 7.5" />,
};

export function Icon({ name, size = 18, label, className }: { name: string; size?: number; label?: string; className?: string }) {
  const path = P[name] ?? P.node;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      {path}
    </svg>
  );
}

/** Raw path data for use inside other SVGs (skill tree nodes). */
export function iconPath(name: string): ReactElement {
  return P[name] ?? P.node!;
}

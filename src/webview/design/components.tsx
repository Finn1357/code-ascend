/** SIGNAL design-system components. */
import { useEffect, useId, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Icon } from './icons';
import { playSound } from '../sound';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

export function Button({
  variant = 'secondary',
  size = 'md',
  icon,
  loading,
  block,
  children,
  className,
  onClick,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: 'sm' | 'md' | 'lg'; icon?: string; loading?: boolean; block?: boolean }) {
  const classes = ['ca-btn', variant !== 'secondary' && `ca-btn--${variant}`, size !== 'md' && `ca-btn--${size}`, block && 'ca-btn--block', className]
    .filter(Boolean)
    .join(' ');
  return (
    <button
      type="button"
      className={classes}
      aria-busy={loading || undefined}
      onClick={(e) => {
        playSound('click');
        onClick?.(e);
      }}
      {...rest}
    >
      {loading ? <span className="ca-btn__spinner" aria-hidden /> : icon ? <Icon name={icon} size={15} /> : null}
      {children}
    </button>
  );
}

export function IconButton({ icon, label, onClick, disabled }: { icon: string; label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" className="ca-icon-btn" aria-label={label} title={label} onClick={onClick} disabled={disabled}>
      <Icon name={icon} size={16} />
    </button>
  );
}

export function Card({
  children,
  variant,
  className,
  onClick,
  as = 'section',
  label,
}: {
  children: ReactNode;
  variant?: 'hero' | 'boss' | 'holo' | 'locked' | 'flush';
  className?: string;
  onClick?: () => void;
  as?: 'section' | 'div' | 'article' | 'header';
  label?: string;
}) {
  const Tag = as;
  const classes = ['ca-card', variant && `ca-card--${variant}`, variant === 'hero' && 'ca-card--holo', onClick && 'ca-card--interactive', className]
    .filter(Boolean)
    .join(' ');
  return (
    <Tag className={classes} onClick={onClick} aria-label={label}>
      {children}
    </Tag>
  );
}

export function SectionTitle({ children, extra }: { children: ReactNode; extra?: ReactNode }) {
  return (
    <h2 className="ca-section-title">
      <span>{children}</span>
      {extra ? <span className="ca-section-title__extra">{extra}</span> : null}
    </h2>
  );
}

export function Tag({ children, tone, icon }: { children: ReactNode; tone?: 'accent' | 'accent-2' | 'accent-3' | 'danger' | 'warning'; icon?: string }) {
  return (
    <span className={`ca-tag ${tone ? `ca-tag--${tone}` : ''}`}>
      {icon ? <Icon name={icon} size={11} /> : null}
      {children}
    </span>
  );
}

export function Difficulty({ level, label }: { level: number; label: string }) {
  return (
    <span className="ca-diff" role="img" aria-label={label} title={label}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className={`ca-diff__pip ${i <= level ? 'ca-diff__pip--on' : ''}`} />
      ))}
    </span>
  );
}

export function ProgressBar({
  value,
  max = 1,
  variant,
  label,
  thick,
}: {
  value: number;
  max?: number;
  variant?: 'hp' | 'purple';
  label: string;
  thick?: boolean;
}) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div
      className={`ca-progress ${variant ? `ca-progress--${variant}` : ''} ${thick ? 'ca-progress--thick' : ''}`}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.round(value)}
    >
      <div className="ca-progress__fill" style={{ width: `${pct}%` }} />
    </div>
  );
}

export function Ring({ value, max, size = 44, label }: { value: number; max: number; size?: number; label: string }) {
  const stroke = 4;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = max > 0 ? value / max : 0;
  return (
    <span className="ca-ring" role="img" aria-label={label}>
      <svg width={size} height={size}>
        <circle className="ca-ring__track" cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} />
        <circle
          className="ca-ring__value"
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct)}
          strokeLinecap="butt"
        />
      </svg>
      <span className="ca-ring__label">{Math.round(pct * 100)}%</span>
    </span>
  );
}

export function Stat({ value, label }: { value: ReactNode; label: string }) {
  return (
    <div className="ca-stat">
      <span className="ca-stat__value">{value}</span>
      <span className="ca-stat__label">{label}</span>
    </div>
  );
}

export function GlitchText({ text, className }: { text: string; className?: string }) {
  return (
    <span className={`ca-glitch ${className ?? ''}`} data-text={text}>
      {text}
    </span>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="ca-kbd">{children}</kbd>;
}

export function CodeBlock({
  code,
  language = 'python',
  title,
  lineNumbers,
  actions,
  footer,
}: {
  code: string;
  language?: string;
  title?: string;
  lineNumbers?: boolean;
  actions?: ReactNode;
  footer?: ReactNode;
}) {
  const lines = code.replace(/\n$/, '').split('\n');
  return (
    <div className="ca-terminal">
      <div className="ca-terminal__bar">
        <span className="ca-terminal__dots" aria-hidden>
          <i />
          <i />
          <i />
        </span>
        <span className="ca-grow">{title ?? language}</span>
        {actions}
      </div>
      <pre>
        <code>
          {lineNumbers
            ? lines.map((l, i) => (
                <span key={i}>
                  <span className="ca-code-line-no" aria-hidden>
                    {i + 1}
                  </span>
                  {l}
                  {'\n'}
                </span>
              ))
            : lines.join('\n')}
        </code>
      </pre>
      {footer}
    </div>
  );
}

export function OutputBlock({ text, label, tone }: { text: string; label: string; tone?: 'danger' | 'accent' }) {
  return (
    <div className="ca-run-output">
      <div className={`ca-run-output__label ${tone ? `ca-${tone}` : ''}`}>{label}</div>
      <pre className="ca-wrap">{text || ' '}</pre>
    </div>
  );
}

export function Switch({ checked, onChange, label, description }: { checked: boolean; onChange: (v: boolean) => void; label: string; description?: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} className="ca-switch" onClick={() => onChange(!checked)}>
      <span>
        <span style={{ display: 'block', fontWeight: 600 }}>{label}</span>
        {description ? <span className="ca-muted" style={{ fontSize: 'var(--ca-fs-sm)' }}>{description}</span> : null}
      </span>
      <span className="ca-switch__track" aria-hidden />
    </button>
  );
}

export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="ca-segmented" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Modal({ title, children, onClose, wide, actions }: { title: string; children: ReactNode; onClose: () => void; wide?: boolean; actions?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const node = ref.current;
    const focusables = () => Array.from(node?.querySelectorAll<HTMLElement>('button, [href], input, textarea, select, [tabindex]:not([tabindex="-1"])') ?? []);
    focusables()[0]?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
      if (e.key === 'Tab') {
        const items = focusables();
        if (items.length === 0) return;
        const first = items[0]!;
        const last = items[items.length - 1]!;
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      previous?.focus?.();
    };
  }, [onClose]);
  return (
    <div className="ca-modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} className={`ca-modal ${wide ? 'ca-modal--wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <Card>
          <h2 id={titleId} style={{ marginBottom: 'var(--ca-s-4)', fontSize: 'var(--ca-fs-xl)' }}>
            {title}
          </h2>
          {children}
          {actions ? <div className="ca-modal__actions">{actions}</div> : null}
        </Card>
      </div>
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="ca-empty">{children}</div>;
}

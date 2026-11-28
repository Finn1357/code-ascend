/**
 * Single-series column chart (statistics page). Accessibility and dataviz rules:
 * - one series → no legend; the title names it; colour comes from the theme accent token
 * - columns ≤ 24px, 4px rounded data-end, square at the baseline, air between columns
 * - every column is a hit target (the whole slot) with the same tooltip on hover and keyboard focus
 *   (roving tabindex, ←/→ move); a table view shows every value without hovering
 * - all text is rendered as React text (no innerHTML)
 */
import { useState, type KeyboardEvent } from 'react';

export interface BarDatum {
  key: string;
  /** short axis label */
  label: string;
  /** full label for tooltip, accessible name and table */
  longLabel: string;
  value: number;
  /** formatted value */
  display: string;
}

function niceMax(max: number): number {
  if (max <= 2) return 2;
  const pow = 10 ** Math.floor(Math.log10(max));
  const steps = [1, 2, 2.5, 5, 10];
  return (steps.find((s) => s * pow >= max) ?? 10) * pow;
}

export function BarChart({
  title,
  data,
  formatAxis,
  tableLabel,
  hideTableLabel,
  valueHeader,
  emptyLabel,
  height = 140,
}: {
  title: string;
  data: BarDatum[];
  formatAxis: (value: number) => string;
  tableLabel: string;
  hideTableLabel: string;
  valueHeader: string;
  /** shown instead of an all-zero chart */
  emptyLabel: string;
  height?: number;
}) {
  const [active, setActive] = useState<number | null>(null);
  const [focusIndex, setFocusIndex] = useState(Math.max(0, data.length - 1));
  const [table, setTable] = useState(false);
  const max = niceMax(Math.max(...data.map((d) => d.value), 0));
  const labelEvery = data.length > 10 ? 2 : 1;

  const onKey = (e: KeyboardEvent<HTMLDivElement>, i: number) => {
    const delta = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!delta) return;
    e.preventDefault();
    const next = Math.min(data.length - 1, Math.max(0, i + delta));
    setFocusIndex(next);
    const el = (e.currentTarget.parentElement?.children[next] as HTMLElement | undefined) ?? undefined;
    el?.focus();
  };

  const shown = active !== null ? data[active] : undefined;
  if (data.every((d) => d.value === 0)) {
    return (
      <p className="ca-muted" style={{ fontSize: 'var(--ca-fs-sm)' }}>
        {emptyLabel}
      </p>
    );
  }
  return (
    <figure className="ca-chart">
      <div className="ca-chart__frame">
        <div className="ca-chart__scale" aria-hidden>
          <span>{formatAxis(max)}</span>
          <span>{formatAxis(max / 2)}</span>
          <span>0</span>
        </div>
        <div className="ca-chart__plot" style={{ height }}>
          <div className="ca-chart__gridline" style={{ bottom: '50%' }} aria-hidden />
          <div className="ca-chart__gridline" style={{ bottom: '100%' }} aria-hidden />
          <div className="ca-chart__bars" role="group" aria-label={title}>
            {data.map((d, i) => (
              <div
                key={d.key}
                className="ca-chart__slot"
                role="img"
                aria-label={`${d.longLabel}: ${d.display}`}
                tabIndex={i === focusIndex ? 0 : -1}
                data-active={active === i}
                onPointerEnter={() => setActive(i)}
                onPointerLeave={() => setActive((a) => (a === i ? null : a))}
                onFocus={() => {
                  setActive(i);
                  setFocusIndex(i);
                }}
                onBlur={() => setActive((a) => (a === i ? null : a))}
                onKeyDown={(e) => onKey(e, i)}
              >
                <span className="ca-chart__bar" style={{ height: `${(d.value / max) * 100}%` }} />
              </div>
            ))}
          </div>
          {shown ? (
            <div className="ca-chart__tooltip" style={{ left: `${((active! + 0.5) / data.length) * 100}%` }} aria-hidden>
              <strong>{shown.display}</strong>
              <span>{shown.longLabel}</span>
            </div>
          ) : null}
        </div>
      </div>
      <div className="ca-chart__axis" aria-hidden>
        {data.map((d, i) => (
          <span key={d.key}>{i % labelEvery === (data.length - 1) % labelEvery ? d.label : ''}</span>
        ))}
      </div>
      <button type="button" className="ca-chart__toggle" aria-expanded={table} onClick={() => setTable((v) => !v)}>
        {table ? hideTableLabel : tableLabel}
      </button>
      {table ? (
        <table className="ca-chart__table">
          <caption className="ca-sr-only">{title}</caption>
          <thead>
            <tr>
              <th scope="col" />
              <th scope="col">{valueHeader}</th>
            </tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.key}>
                <th scope="row">{d.longLabel}</th>
                <td>{d.display}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
    </figure>
  );
}

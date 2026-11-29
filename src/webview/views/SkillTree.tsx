/** Interactive, zoomable skill tree. Keyboard: arrows move between nodes, +/− zoom, 0 resets. */
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type WheelEvent } from 'react';
import type { AppState, ItemSummary, SkillNodeView, SkillTreeView } from '../../shared/viewModels';
import { send } from '../bridge';
import { Button, Card, IconButton, ProgressBar, SectionTitle, Tag } from '../design/components';
import { Icon, iconPath } from '../design/icons';
import { formatRelative, useT } from '../i18n';
import { activeTree, CourseSwitch, ListItem, PageHead } from './common';

const SX = 190;
const SY = 140;
const PAD = 90;

function nodeShape(kind: SkillNodeView['kind'], r: number): string {
  if (kind === 'boss') {
    const pts = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
      const a = (Math.PI / 4) * i + Math.PI / 8;
      return `${(Math.cos(a) * r * 1.12).toFixed(1)},${(Math.sin(a) * r * 1.12).toFixed(1)}`;
    });
    return pts.join(' ');
  }
  if (kind === 'project') return `${-r},${-r * 0.8} ${r},${-r * 0.8} ${r},${r * 0.8} ${-r},${r * 0.8}`;
  const pts = [0, 1, 2, 3, 4, 5].map((i) => {
    const a = (Math.PI / 3) * i - Math.PI / 2;
    return `${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}`;
  });
  return pts.join(' ');
}

export function SkillTree({ app }: { app: AppState }) {
  const tree = activeTree(app);
  // Keyed by tree so selection and zoom reset when the learner switches courses.
  return <SkillTreeCanvas key={tree?.id ?? 'none'} app={app} tree={tree} />;
}

function SkillTreeCanvas({ app, tree }: { app: AppState; tree: SkillTreeView | undefined }) {
  const { t, lang } = useT();
  const nodes = useMemo(() => tree?.nodes ?? [], [tree]);
  const [selected, setSelected] = useState<string | undefined>(() => nodes.find((n) => n.state === 'in-progress' || n.state === 'available')?.id);
  const [view, setView] = useState({ x: 0, y: 0, k: 1 });
  const canvasRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; vx: number; vy: number; moved: boolean } | null>(null);
  const nodeRefs = useRef(new Map<string, SVGGElement>());

  const layout = useMemo(() => {
    const xs = nodes.map((n) => n.position.x);
    const ys = nodes.map((n) => n.position.y);
    const minX = Math.min(...xs, 0);
    const minY = Math.min(...ys, 0);
    const width = (Math.max(...xs, 0) - minX) * SX + PAD * 2;
    const height = (Math.max(...ys, 0) - minY) * SY + PAD * 2;
    const pos = new Map(nodes.map((n) => [n.id, { x: (n.position.x - minX) * SX + PAD, y: (n.position.y - minY) * SY + PAD }]));
    return { width, height, pos };
  }, [nodes]);

  const fit = useCallback(() => {
    const el = canvasRef.current;
    if (!el) return;
    // Fit the width (labels stay readable); tall trees start at the top and can be panned.
    const k = Math.min(1.1, Math.max(0.7, el.clientWidth / layout.width));
    const fitsVertically = layout.height * k <= el.clientHeight;
    setView({ k, x: (el.clientWidth - layout.width * k) / 2, y: fitsVertically ? (el.clientHeight - layout.height * k) / 2 : 30 });
  }, [layout]);

  useEffect(() => {
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [fit]);

  const zoom = (factor: number, cx?: number, cy?: number) => {
    const el = canvasRef.current;
    const px = cx ?? (el ? el.clientWidth / 2 : 0);
    const py = cy ?? (el ? el.clientHeight / 2 : 0);
    setView((v) => {
      const k = Math.min(2.5, Math.max(0.3, v.k * factor));
      return { k, x: px - ((px - v.x) * k) / v.k, y: py - ((py - v.y) * k) / v.k };
    });
  };

  const onWheel = (e: WheelEvent) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    zoom(e.deltaY < 0 ? 1.12 : 1 / 1.12, rect ? e.clientX - rect.left : undefined, rect ? e.clientY - rect.top : undefined);
  };
  const onPointerDown = (e: PointerEvent) => {
    drag.current = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y, moved: false };
  };
  const onPointerMove = (e: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (Math.abs(dx) + Math.abs(dy) > 3) {
      if (!d.moved) (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      d.moved = true;
    }
    if (d.moved) setView((v) => ({ ...v, x: d.vx + dx, y: d.vy + dy }));
  };
  const onPointerUp = () => {
    drag.current = null;
  };

  const moveFocus = (fromId: string, dir: 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight') => {
    const from = layout.pos.get(fromId);
    if (!from) return;
    let best: { id: string; score: number } | undefined;
    for (const [id, p] of layout.pos) {
      if (id === fromId) continue;
      const dx = p.x - from.x;
      const dy = p.y - from.y;
      const primary = dir === 'ArrowRight' ? dx : dir === 'ArrowLeft' ? -dx : dir === 'ArrowDown' ? dy : -dy;
      if (primary <= 0) continue;
      const secondary = dir === 'ArrowRight' || dir === 'ArrowLeft' ? Math.abs(dy) : Math.abs(dx);
      const score = primary + secondary * 2;
      if (!best || score < best.score) best = { id, score };
    }
    if (best) {
      setSelected(best.id);
      nodeRefs.current.get(best.id)?.focus();
    }
  };

  const onCanvasKey = (e: KeyboardEvent) => {
    if (e.key === '+' || e.key === '=') zoom(1.15);
    else if (e.key === '-') zoom(1 / 1.15);
    else if (e.key === '0') fit();
  };

  const focusNodes = new Set(tree?.specializations.find((s) => s.chosen)?.nodes ?? []);
  const selectedNode = nodes.find((n) => n.id === selected);
  const allItems: ItemSummary[] = app.packs.flatMap((p) => p.modules.flatMap((m) => m.items));
  const nodeItems = selectedNode ? selectedNode.items.map((id) => allItems.find((i) => i.id === id)).filter((i): i is ItemSummary => !!i) : [];

  if (!tree) return null;
  return (
    <div>
      <PageHead kicker={t('tree.title')} title={tree.title}>
        <div className="ca-stack" style={{ gap: 'var(--ca-s-2)', maxWidth: 460 }}>
          <CourseSwitch app={app} />
          <p className="ca-muted" style={{ margin: 0, fontSize: 'var(--ca-fs-sm)' }}>
            {t('tree.help')}
          </p>
        </div>
      </PageHead>
      <div className="ca-tree">
        <div
          ref={canvasRef}
          className="ca-tree__canvas"
          onWheel={onWheel}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onKeyDown={onCanvasKey}
        >
          <div className="ca-tree__controls">
            <IconButton icon="plus" label={t('tree.zoomIn')} onClick={() => zoom(1.2)} />
            <IconButton icon="minus" label={t('tree.zoomOut')} onClick={() => zoom(1 / 1.2)} />
            <IconButton icon="target" label={t('tree.reset')} onClick={fit} />
          </div>
          <div className="ca-tree__legend" aria-hidden>
            {(['locked', 'available', 'in-progress', 'completed', 'mastered'] as const).map((s) => (
              <span key={s} className="ca-row" style={{ gap: 6 }}>
                <span className="ca-mini-node" data-state={s} style={{ width: 10, height: 10 }} />
                {t(`status.${s}`)}
              </span>
            ))}
          </div>
          <svg width="100%" height="100%" role="group" aria-label={tree.title}>
            <g transform={`translate(${view.x},${view.y}) scale(${view.k})`}>
              {nodes.flatMap((n) =>
                n.requires.map((req) => {
                  const a = layout.pos.get(req);
                  const b = layout.pos.get(n.id);
                  if (!a || !b) return null;
                  const from = nodes.find((x) => x.id === req);
                  const active = from?.state === 'completed' || from?.state === 'mastered';
                  const my = (a.y + b.y) / 2;
                  return <path key={`${req}-${n.id}`} className="ca-tree__edge" data-active={active} d={`M${a.x},${a.y} C${a.x},${my} ${b.x},${my} ${b.x},${b.y}`} />;
                }),
              )}
              {nodes.map((n) => {
                const p = layout.pos.get(n.id)!;
                const r = n.kind === 'skill' ? 32 : 38;
                const ringR = r + 9;
                const c = 2 * Math.PI * ringR;
                return (
                  <g
                    key={n.id}
                    ref={(el) => {
                      if (el) nodeRefs.current.set(n.id, el);
                    }}
                    className="ca-node"
                    data-state={n.state}
                    data-kind={n.kind}
                    data-selected={selected === n.id}
                    data-focus={focusNodes.has(n.id)}
                    transform={`translate(${p.x},${p.y})`}
                    tabIndex={0}
                    role="button"
                    aria-pressed={selected === n.id}
                    aria-label={`${n.title} — ${t(`status.${n.state}`)} — ${t('tree.competence')}: ${t(`competence.${n.competence}`)}${focusNodes.has(n.id) ? ` — ${t('tree.spec.marker')}` : ''}`}
                    onClick={() => {
                      if (!drag.current?.moved) setSelected(n.id);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelected(n.id);
                      } else if (e.key.startsWith('Arrow')) {
                        e.preventDefault();
                        moveFocus(n.id, e.key as 'ArrowUp');
                      }
                    }}
                  >
                    <circle className="ca-node__ring-bg" r={ringR} />
                    <circle className="ca-node__ring" r={ringR} strokeDasharray={c} strokeDashoffset={c * (1 - n.competence / 5)} transform="rotate(-90)" />
                    <polygon className="ca-node__shape" points={nodeShape(n.kind, r)} />
                    <g className="ca-node__icon" transform="translate(-12,-12)" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
                      {iconPath(n.icon)}
                    </g>
                    {focusNodes.has(n.id) ? (
                      <g className="ca-node__focus" transform={`translate(${ringR - 4},${-ringR + 4})`} aria-hidden>
                        <circle r={10} />
                        <text y={4}>★</text>
                      </g>
                    ) : null}
                    <text className="ca-node__label" y={ringR + 18}>
                      {n.title}
                    </text>
                    <text className="ca-node__sub" y={ringR + 31}>
                      {n.state === 'locked' ? t('status.locked') : `${n.done}/${n.total} · ${t(`competence.${n.competence}`)}`}
                    </text>
                  </g>
                );
              })}
            </g>
          </svg>
        </div>

        <Card className="ca-stack" as="div">
          {selectedNode ? (
            <>
              <div className="ca-row-wrap">
                <Tag tone={selectedNode.state === 'mastered' ? 'accent-2' : selectedNode.state === 'completed' ? 'accent' : selectedNode.state === 'in-progress' ? 'warning' : selectedNode.state === 'available' ? 'accent-3' : undefined}>
                  {t(`status.${selectedNode.state}`)}
                </Tag>
                {selectedNode.kind !== 'skill' ? <Tag tone="danger">{t(`type.${selectedNode.kind}`)}</Tag> : null}
              </div>
              <h2 style={{ fontSize: 'var(--ca-fs-xl)' }}>{selectedNode.title}</h2>
              <p className="ca-muted" style={{ margin: 0 }}>
                {selectedNode.description}
              </p>
              <div>
                <div className="ca-spread ca-label">
                  <span>{t('tree.competence')}</span>
                  <span className="ca-accent">{t(`competence.${selectedNode.competence}`)}</span>
                </div>
                <div className="ca-competence" role="img" aria-label={`${t('tree.competence')}: ${selectedNode.competence}/5`}>
                  {[1, 2, 3, 4, 5].map((lvl) => (
                    <span key={lvl} data-on={selectedNode.competence >= lvl} data-level={lvl} />
                  ))}
                </div>
                <p className="ca-faint" style={{ fontSize: 'var(--ca-fs-xs)', marginTop: 6 }}>
                  {t('tree.masteryHint')}
                </p>
              </div>
              {selectedNode.reviewsPassed || selectedNode.nextReviewAt ? (
                <div className="ca-muted" style={{ fontSize: 'var(--ca-fs-sm)' }}>
                  {t('tree.reviews', { n: selectedNode.reviewsPassed })}
                  {selectedNode.nextReviewAt ? ` · ${t('tree.review', { when: formatRelative(selectedNode.nextReviewAt, lang) })}` : ''}
                </div>
              ) : null}
              {selectedNode.requires.length ? (
                <div>
                  <div className="ca-label">{t('tree.requires')}</div>
                  <div className="ca-row-wrap">
                    {selectedNode.requires.map((r) => {
                      const req = nodes.find((n) => n.id === r);
                      return (
                        <button key={r} type="button" className="ca-tag" onClick={() => setSelected(r)}>
                          {req?.title ?? r}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}
              <div>
                <SectionTitle extra={`${selectedNode.done}/${selectedNode.total}`}>{t('tree.items')}</SectionTitle>
                <div className="ca-list">
                  {nodeItems.map((item) => (
                    <ListItem key={item.id} item={item} />
                  ))}
                </div>
              </div>
            </>
          ) : (
            <p className="ca-muted">{t('tree.select')}</p>
          )}
        </Card>
      </div>
      {tree.specializations.length ? <Specializations tree={tree} /> : null}
    </div>
  );
}

function Specializations({ tree }: { tree: SkillTreeView }) {
  const { t } = useT();
  return (
    <section style={{ marginTop: 'var(--ca-s-6)' }}>
      <SectionTitle>{t('tree.spec.title')}</SectionTitle>
      <p className="ca-muted" style={{ marginTop: 0, maxWidth: 760, fontSize: 'var(--ca-fs-sm)' }}>
        {t('tree.spec.help')}
      </p>
      <div className="ca-grid">
        {tree.specializations.map((s) => (
          <Card key={s.id} as="article" className="ca-col-4" variant={s.chosen ? 'hero' : undefined}>
            <div className="ca-spread" style={{ alignItems: 'flex-start' }}>
              <div className="ca-row">
                <span className="ca-mode-icon" aria-hidden>
                  <Icon name={s.icon} size={18} />
                </span>
                <h3 className="ca-mode-title" style={{ fontSize: 'var(--ca-fs-md)' }}>
                  {s.title}
                </h3>
              </div>
              {s.complete ? (
                <Tag tone="accent-2" icon="crown">
                  {t('tree.spec.complete')}
                </Tag>
              ) : s.chosen ? (
                <Tag tone="accent" icon="star">
                  {t('tree.spec.active')}
                </Tag>
              ) : null}
            </div>
            <p className="ca-muted" style={{ fontSize: 'var(--ca-fs-sm)' }}>
              {s.description}
            </p>
            <div className="ca-row-wrap" style={{ marginBottom: 'var(--ca-s-3)' }}>
              {s.nodes.map((id) => (
                <span key={id} className="ca-tag">
                  {tree.nodes.find((n) => n.id === id)?.title ?? id}
                </span>
              ))}
            </div>
            <div className="ca-spread ca-mono ca-muted" style={{ fontSize: 'var(--ca-fs-xs)', marginBottom: 4 }}>
              <span>{t('tree.spec.progress', { n: s.independent, total: s.total })}</span>
            </div>
            <ProgressBar value={s.independent} max={s.total} variant="purple" label={`${s.title} ${s.independent}/${s.total}`} />
            <div style={{ marginTop: 'var(--ca-s-3)' }}>
              {s.chosen ? (
                <Button size="sm" variant="ghost" icon="x" onClick={() => send({ type: 'specialization.select', packId: tree.packId, specId: null })}>
                  {t('tree.spec.clear')}
                </Button>
              ) : (
                <Button size="sm" icon="star" onClick={() => send({ type: 'specialization.select', packId: tree.packId, specId: s.id })}>
                  {t('tree.spec.focus')}
                </Button>
              )}
            </div>
          </Card>
        ))}
      </div>
    </section>
  );
}

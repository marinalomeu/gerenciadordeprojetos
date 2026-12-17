import { useEffect, useRef, useState } from "react";
import type { BurndownPoint } from "../../utils/planning";
import { formatShort } from "../../utils/dates";

const REAL = "#20384a";
const IDEAL = "#94a3b8";

/** Burndown de tarefas restantes: linha real (azul escuro) x ritmo ideal (cinza tracejado). */
export function Burndown({ points, height = 190 }: { points: BurndownPoint[]; height?: number }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(560);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    const node = wrap.current;
    if (!node) return;
    const ro = new ResizeObserver(() => setWidth(node.clientWidth || 560));
    ro.observe(node);
    return () => ro.disconnect();
  }, []);

  const max = Math.max(1, ...points.map(p => p.ideal));
  const pad = { l: 30, r: 12, t: 12, b: 24 };
  const w = Math.max(200, width);
  const iw = w - pad.l - pad.r, ih = height - pad.t - pad.b;
  const x = (i: number) => pad.l + (points.length > 1 ? (i / (points.length - 1)) * iw : 0);
  const y = (v: number) => pad.t + ih - (v / max) * ih;
  const line = (vals: (number | null)[]) => vals.reduce<string>((d, v, i) => v === null ? d : `${d}${d ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`, "");
  const ticks = Array.from(new Set([0, Math.round(max / 2), Math.round(max)]));
  const lastReal = points.reduce((last, p, i) => p.remaining !== null ? i : last, -1);
  const step = Math.max(1, Math.ceil(points.length / Math.max(2, Math.floor(iw / 85))));
  const h = hover !== null ? points[hover] : null;

  if (!points.length) return null;
  return <div ref={wrap} className="relative">
    <div className="mb-2 flex flex-wrap items-center gap-4 text-[12px] text-muted">
      <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 rounded" style={{ background: REAL }} /> Restantes</span>
      <span className="flex items-center gap-1.5"><span className="w-4 border-t-2 border-dashed" style={{ borderColor: IDEAL }} /> Ritmo ideal</span>
    </div>
    <svg width={w} height={height} role="img" aria-label="Burndown do sprint: tarefas restantes por dia comparadas ao ritmo ideal"
      onMouseLeave={() => setHover(null)}
      onMouseMove={e => { const r = e.currentTarget.getBoundingClientRect(); const i = Math.round(((e.clientX - r.left - pad.l) / iw) * (points.length - 1)); setHover(Math.min(points.length - 1, Math.max(0, i))); }}>
      {ticks.map(t => <g key={t}>
        <line x1={pad.l} x2={w - pad.r} y1={y(t)} y2={y(t)} stroke="#e7e8e3" />
        <text x={pad.l - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="#6f7b83">{t}</text>
      </g>)}
      {points.map((p, i) => (i % step === 0 && points.length - 1 - i >= step) || i === points.length - 1 ? <text key={p.date} x={x(i)} y={height - 6} textAnchor={i === 0 ? "start" : i === points.length - 1 ? "end" : "middle"} fontSize="11" fill="#6f7b83">{formatShort(p.date)}</text> : null)}
      <path d={line(points.map(p => p.ideal))} fill="none" stroke={IDEAL} strokeWidth={2} strokeDasharray="5 4" />
      <path d={line(points.map(p => p.remaining))} fill="none" stroke={REAL} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
      {lastReal >= 0 && <circle cx={x(lastReal)} cy={y(points[lastReal].remaining!)} r={4.5} fill={REAL} stroke="#fff" strokeWidth={2} />}
      {h && <line x1={x(hover!)} x2={x(hover!)} y1={pad.t} y2={pad.t + ih} stroke="#cbd5e1" />}
    </svg>
    {h && <div className="pointer-events-none absolute top-6 rounded-lg border border-line bg-white px-3 py-2 text-[12px] shadow-soft"
      style={{ left: Math.min(Math.max(0, x(hover!) - 70), w - 150), width: 140 }}>
      <p className="font-medium text-ink">{formatShort(h.date)}</p>
      <p className="mt-0.5 flex justify-between text-muted"><span>Restantes</span><strong className="font-semibold text-ink tabular-nums">{h.remaining ?? "—"}</strong></p>
      <p className="flex justify-between text-muted"><span>Ideal</span><span className="tabular-nums">{Math.round(h.ideal * 10) / 10}</span></p>
    </div>}
  </div>;
}

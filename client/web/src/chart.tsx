import { useRef, useState } from 'react';
import type { DailyPoint } from './api';
import { shortDate } from './format';

/**
 * One-series area chart with a crosshair + tooltip. Built for the dark results panel.
 * Lines stay 2px whatever the width (non-scaling stroke); hover target is the whole plot.
 */
export function AreaChart({ points, label, height = 150, format = String }: { points: DailyPoint[]; label: string; height?: number; format?: (v: number) => string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<number>();
  const max = Math.max(1, ...points.map((p) => p.value));
  const W = 1000, H = 100, pad = 6;
  const x = (i: number) => (i / Math.max(1, points.length - 1)) * W;
  const y = (v: number) => H - pad - (v / max) * (H - pad * 2);
  const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ');
  const area = `${line} L${W},${H} L0,${H} Z`;

  const onMove = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    setHover(Math.round(((e.clientX - r.left) / r.width) * (points.length - 1)));
  };
  const h = hover === undefined ? undefined : points[Math.min(points.length - 1, Math.max(0, hover))];
  const hx = hover === undefined ? 0 : (Math.min(points.length - 1, Math.max(0, hover)) / Math.max(1, points.length - 1)) * 100;

  return (
    <figure className="m-0">
      <div ref={ref} className="relative cursor-crosshair touch-none" style={{ height }} onPointerMove={onMove} onPointerLeave={() => setHover(undefined)}>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" role="img" aria-label={label}>
          <defs>
            <linearGradient id="area-fill" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="var(--marigold)" stopOpacity="0.35" />
              <stop offset="1" stopColor="var(--marigold)" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[0.5, 1].map((f) => (
            <line key={f} x1="0" x2={W} y1={y(max * f)} y2={y(max * f)} stroke="white" strokeOpacity="0.08" vectorEffect="non-scaling-stroke" />
          ))}
          <path d={area} fill="url(#area-fill)" />
          <path d={line} fill="none" stroke="var(--marigold)" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          <line x1="0" x2={W} y1={H} y2={H} stroke="white" strokeOpacity="0.15" vectorEffect="non-scaling-stroke" />
        </svg>
        <span className="num absolute top-0 right-0 -translate-y-full pb-1 text-[11px] text-white/40">{format(max)}</span>
        {h && (
          <>
            <span className="pointer-events-none absolute top-0 bottom-0 w-px bg-white/30" style={{ left: `${hx}%` }} />
            <span
              className="pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-ink bg-marigold"
              style={{ left: `${hx}%`, top: `${(y(h.value) / H) * 100}%` }}
            />
            <span
              className="num pointer-events-none absolute -top-2 z-10 rounded-[8px] bg-white px-2.5 py-1.5 text-xs whitespace-nowrap text-ink shadow-lg"
              style={{ left: `${hx}%`, transform: `translate(${hx > 80 ? '-100%' : hx < 20 ? '0' : '-50%'}, -100%)` }}
            >
              <span className="text-ink-soft">{shortDate(h.day)}</span> <b className="font-semibold">{format(h.value)}</b>
            </span>
          </>
        )}
      </div>
      <figcaption className="num mt-2 flex justify-between text-[11px] text-white/45">
        <span>{points[0] && shortDate(points[0].day)}</span>
        <span>{points[Math.floor(points.length / 2)] && shortDate(points[Math.floor(points.length / 2)].day)}</span>
        <span>Today</span>
      </figcaption>
      <table className="sr-only">
        <caption>{label}</caption>
        <tbody>{points.map((p) => <tr key={p.day}><th>{p.day}</th><td>{p.value}</td></tr>)}</tbody>
      </table>
    </figure>
  );
}

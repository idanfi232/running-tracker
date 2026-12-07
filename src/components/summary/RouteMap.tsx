import { STEP_STYLE } from '../ui';
import type { GpsPoint, RunRecord, StepKind } from '../../types/workout';

/** Offline-friendly SVG route, colored by step type. */
export default function RouteMap({ run }: { run: RunRecord }) {
  const pts: GpsPoint[] = run.trackPoints;
  if (pts.length < 2) return null;
  const kindOf = new Map<number, StepKind>(run.stepSummaries.map((s) => [s.stepIndex, s.kind]));

  const lat0 = pts.reduce((a, p) => a + p.lat, 0) / pts.length;
  const kx = Math.cos((lat0 * Math.PI) / 180);
  const xs = pts.map((p) => p.lng * kx);
  const ys = pts.map((p) => -p.lat);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys), maxY = Math.max(...ys);
  const W = 320, H = 200, pad = 14;
  const span = Math.max(maxX - minX, maxY - minY, 1e-9);
  const sc = (Math.min(W, H) - pad * 2) / span;
  const ox = (W - (maxX - minX) * sc) / 2;
  const oy = (H - (maxY - minY) * sc) / 2;
  const X = (i: number) => ox + (xs[i] - minX) * sc;
  const Y = (i: number) => oy + (ys[i] - minY) * sc;

  const segs: { d: string; color: string }[] = [];
  let cur = { kind: kindOf.get(pts[0].stepIndex) ?? 'work', d: `M${X(0)},${Y(0)}` };
  for (let i = 1; i < pts.length; i++) {
    const kind = kindOf.get(pts[i].stepIndex) ?? 'work';
    if (kind !== cur.kind) {
      segs.push({ d: cur.d, color: STEP_STYLE[cur.kind].hex });
      cur = { kind, d: `M${X(i - 1)},${Y(i - 1)}` };
    }
    cur.d += ` L${X(i)},${Y(i)}`;
  }
  segs.push({ d: cur.d, color: STEP_STYLE[cur.kind].hex });

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full rounded-2xl bg-slate-900">
      {segs.map((s, i) => (
        <path key={i} d={s.d} fill="none" stroke={s.color} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
      ))}
      <circle cx={X(0)} cy={Y(0)} r={5} fill="#34d399" />
      <circle cx={X(pts.length - 1)} cy={Y(pts.length - 1)} r={5} fill="#f8fafc" />
    </svg>
  );
}

import type { RunRecord, StepKind } from '../../types/workout';

export const TILE_URL = 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png';
export const TILE_ATTRIBUTION =
  '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors © <a href="https://carto.com/attributions">CARTO</a>';

export interface RouteSegment {
  kind: StepKind;
  latlngs: [number, number][];
}

/** Splits a run's track into consecutive same-step-type segments (for colouring). */
export function routeSegments(run: RunRecord): RouteSegment[] {
  const pts = run.trackPoints;
  if (pts.length === 0) return [];
  const kindOf = new Map<number, StepKind>(run.stepSummaries.map((s) => [s.stepIndex, s.kind]));
  const kind = (i: number): StepKind => kindOf.get(pts[i].stepIndex) ?? 'work';
  const segs: RouteSegment[] = [];
  let cur: RouteSegment = { kind: kind(0), latlngs: [[pts[0].lat, pts[0].lng]] };
  for (let i = 1; i < pts.length; i++) {
    const k = kind(i);
    if (k !== cur.kind) {
      segs.push(cur);
      cur = { kind: k, latlngs: [[pts[i - 1].lat, pts[i - 1].lng]] }; // overlap so the line has no gaps
    }
    cur.latlngs.push([pts[i].lat, pts[i].lng]);
  }
  segs.push(cur);
  return segs;
}

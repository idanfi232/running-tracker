import type { RunRecord, StepKind } from '../../types/workout';

const OSM_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const OSM_ATTRIBUTION = '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

/**
 * Tile source. Default: OpenStreetMap's public tiles (no key; light use only, attribution required).
 * For heavier use set VITE_MAP_TILE_URL (e.g. a MapTiler / Stadia URL containing your key) and
 * VITE_MAP_ATTRIBUTION. A custom source is shown as-is (pick a dark style at your provider), or set
 * VITE_MAP_DARKEN=1 to darken a light custom style with a CSS filter.
 */
const custom = (import.meta.env.VITE_MAP_TILE_URL as string | undefined)?.trim();
export const TILE_URL = custom || OSM_URL;
export const TILE_ATTRIBUTION = ((import.meta.env.VITE_MAP_ATTRIBUTION as string | undefined) ?? '').trim() || OSM_ATTRIBUTION;
/** The default OSM style is light; darken it with a CSS filter to match the app theme. */
export const MAP_DARKEN_CLASS =
  !custom || (import.meta.env.VITE_MAP_DARKEN as string | undefined) === '1' ? 'map-darken' : '';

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

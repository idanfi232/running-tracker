import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef } from 'react';
import type { RunRecord } from '../../types/workout';
import { STEP_STYLE } from '../ui';
import { MAP_DARKEN_CLASS, TILE_ATTRIBUTION, TILE_URL, routeSegments } from './mapCommon';

/** Real map with the finished route drawn on top, coloured by step type. */
export default function RunMapLeaflet({ run, onFail }: { run: RunRecord; onFail: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const failRef = useRef(onFail);
  failRef.current = onFail;

  useEffect(() => {
    const el = ref.current;
    if (!el || run.trackPoints.length === 0) return;
    const map = L.map(el, { preferCanvas: true, zoomControl: true });

    let loaded = 0;
    let errors = 0;
    const tiles = L.tileLayer(TILE_URL, { maxZoom: 19, attribution: TILE_ATTRIBUTION }).addTo(map);
    tiles.on('tileload', () => loaded++);
    tiles.on('tileerror', () => {
      errors++;
      if (loaded === 0 && errors >= 4) failRef.current(); // no tiles at all -> fall back to the simple route
    });

    const all: L.LatLngTuple[] = [];
    for (const seg of routeSegments(run)) {
      L.polyline(seg.latlngs, { color: STEP_STYLE[seg.kind].hex, weight: 5, opacity: 0.95, lineCap: 'round' }).addTo(map);
      all.push(...seg.latlngs);
    }
    const first = all[0];
    const last = all[all.length - 1];
    L.circleMarker(first, { radius: 7, color: '#0b0f14', weight: 2, fillColor: '#34d399', fillOpacity: 1 }).addTo(map);
    L.circleMarker(last, { radius: 7, color: '#0b0f14', weight: 2, fillColor: '#f8fafc', fillOpacity: 1 }).addTo(map);

    const bounds = L.latLngBounds(all);
    if (bounds.getSouthWest().distanceTo(bounds.getNorthEast()) < 20) map.setView(first, 17);
    else map.fitBounds(bounds, { padding: [24, 24], maxZoom: 18 });

    const t = window.setTimeout(() => map.invalidateSize(), 200);
    return () => {
      window.clearTimeout(t);
      map.remove();
    };
  }, [run]);

  // isolate: keep Leaflet's internal z-indexes below dialogs, toasts and the nav bar
  return <div ref={ref} dir="ltr" className={`isolate h-72 w-full overflow-hidden rounded-2xl bg-slate-900 ${MAP_DARKEN_CLASS}`} />;
}

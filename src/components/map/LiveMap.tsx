import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../../i18n';
import type { GpsPoint } from '../../types/workout';
import { MAP_DARKEN_CLASS, TILE_ATTRIBUTION, TILE_URL } from './mapCommon';

/** Map shown during a run: follows the runner and extends the route as GPS points arrive. */
export default function LiveMap({ getPoints }: { getPoints: () => GpsPoint[] }) {
  const { t } = useI18n();
  const ref = useRef<HTMLDivElement>(null);
  const [hasFix, setHasFix] = useState(false);
  const getRef = useRef(getPoints);
  getRef.current = getPoints;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const map = L.map(el, { preferCanvas: true, zoomControl: false, attributionControl: true }).setView([32.08, 34.78], 15);
    L.tileLayer(TILE_URL, { maxZoom: 19, attribution: TILE_ATTRIBUTION }).addTo(map);
    const line = L.polyline([], { color: '#34d399', weight: 5, opacity: 0.95, lineCap: 'round' }).addTo(map);
    let me: L.CircleMarker | null = null;
    let drawn = 0;

    const update = () => {
      const pts = getRef.current();
      if (pts.length === 0 || pts.length === drawn) return;
      for (let i = drawn; i < pts.length; i++) line.addLatLng([pts[i].lat, pts[i].lng]);
      const last = pts[pts.length - 1];
      const ll: L.LatLngTuple = [last.lat, last.lng];
      if (!me) {
        me = L.circleMarker(ll, { radius: 8, color: '#f8fafc', weight: 3, fillColor: '#10b981', fillOpacity: 1 }).addTo(map);
        map.setView(ll, 17);
        setHasFix(true);
      } else {
        me.setLatLng(ll);
        map.panTo(ll, { animate: true, duration: 0.5 });
      }
      drawn = pts.length;
    };

    update();
    const id = window.setInterval(update, 1500); // light on battery: not every GPS tick
    const t0 = window.setTimeout(() => map.invalidateSize(), 200);
    return () => {
      window.clearInterval(id);
      window.clearTimeout(t0);
      map.remove();
    };
  }, []);

  return (
    <div className={`relative isolate h-full w-full overflow-hidden rounded-2xl bg-slate-900 ${MAP_DARKEN_CLASS}`} dir="ltr">
      <div ref={ref} className="h-full w-full" />
      {!hasFix && (
        <div className="pointer-events-none absolute inset-0 z-[500] flex items-center justify-center bg-slate-950/60 text-sm font-semibold text-slate-200">
          {t('map.acquiring')}
        </div>
      )}
    </div>
  );
}

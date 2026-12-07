import { Suspense, lazy, useEffect, useState } from 'react';
import { MAP_MODE_KEY, useSetting, type MapMode } from '../../settings';
import type { RunRecord } from '../../types/workout';
import RouteMap from '../summary/RouteMap';

// Leaflet is loaded only when needed, so the main bundle stays small.
const RunMapLeaflet = lazy(() => import('./RunMapLeaflet'));

function useOnline(): boolean {
  const [on, setOn] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
  useEffect(() => {
    const up = () => setOn(true);
    const down = () => setOn(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);
  return on;
}

/** Real map when enabled and reachable; otherwise the simple offline route drawing. */
export default function RunMap({ run }: { run: RunRecord }) {
  const [mode] = useSetting<MapMode>(MAP_MODE_KEY, 'real');
  const online = useOnline();
  const [failed, setFailed] = useState(false);

  if (mode === 'simple' || !online || failed || run.trackPoints.length === 0) return <RouteMap run={run} />;
  return (
    <Suspense fallback={<RouteMap run={run} />}>
      <RunMapLeaflet run={run} onFail={() => setFailed(true)} />
    </Suspense>
  );
}

import type { RunSnapshot } from '../../engine/workoutRunner';
import { formatClock, formatDuration, formatKm, formatMeters, formatPace } from '../../utils/formatters';
import { STEP_STYLE, Stat } from '../ui';

function gpsLabel(acc: number | null): { text: string; cls: string } {
  if (acc == null) return { text: 'Acquiring', cls: 'bg-amber-500/20 text-amber-300' };
  if (acc <= 12) return { text: 'GPS good', cls: 'bg-emerald-500/20 text-emerald-300' };
  return { text: 'GPS weak', cls: 'bg-rose-500/20 text-rose-300' };
}

export function GpsBadge({ accuracy }: { accuracy: number | null }) {
  const g = gpsLabel(accuracy);
  return <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${g.cls}`}>{g.text}</span>;
}

export function ActiveStepCard({ snap }: { snap: RunSnapshot }) {
  const s = snap.step;
  if (!s) {
    return (
      <div className="rounded-2xl bg-slate-900 p-4">
        <div className="text-sm font-bold tracking-widest text-emerald-300">FREE RUN</div>
        <div className="mt-1 text-slate-400">No structured plan — splits every 1 km.</div>
      </div>
    );
  }
  const st = STEP_STYLE[s.step.kind];
  const isDist = s.step.targetType === 'distance';
  return (
    <div className={`rounded-2xl p-4 ${st.bg}`}>
      <div className="flex items-center justify-between">
        <span className={`text-lg font-extrabold tracking-widest ${st.text}`}>{st.label}</span>
        {s.step.totalReps && s.step.totalReps > 1 && (
          <span className="rounded-full bg-slate-950/50 px-3 py-1 text-sm font-bold">
            Rep {s.step.repNumber} / {s.step.totalReps}
          </span>
        )}
      </div>
      <div className="mt-2 flex items-end justify-between">
        <div className="text-4xl font-black tabular-nums">
          {isDist ? `${(s.remaining / 1000).toFixed(2)} km` : formatClock(s.remaining)}
          <span className="ml-2 text-base font-medium text-slate-300">left</span>
        </div>
        <div className="text-right">
          <div className="text-xs uppercase text-slate-400">Step pace</div>
          <div className="text-2xl font-bold tabular-nums">{formatPace(s.paceSecPerKm)}</div>
        </div>
      </div>
      <div className="mt-3 h-4 overflow-hidden rounded-full bg-slate-950/60">
        <div className={`h-full ${st.bar} transition-[width] duration-300`} style={{ width: `${s.progress * 100}%` }} />
      </div>
      <div className="mt-1 text-xs text-slate-400">
        Step {s.index + 1} of {s.total} · target {isDist ? formatMeters(s.step.targetValue) : formatClock(s.step.targetValue)}
        {s.step.kind === 'rest' && s.step.restMode ? ` · ${s.step.restMode.replace('_', ' ')}` : ''}
      </div>
    </div>
  );
}

export function MetricsGrid({ snap }: { snap: RunSnapshot }) {
  return (
    <>
      <div className="grid grid-cols-2 gap-x-4 gap-y-5 rounded-2xl bg-slate-900 p-4">
        <Stat big label="Distance" value={formatKm(snap.totalDistanceMeters)} unit="km" />
        <Stat big label="Time" value={formatDuration(snap.totalElapsedSeconds)} />
        <Stat big label="Pace" value={formatPace(snap.currentPaceSecPerKm)} unit="/km" />
        <Stat big label="Avg pace" value={formatPace(snap.avgPaceSecPerKm)} unit="/km" />
      </div>
      <div className="grid grid-cols-3 gap-3 rounded-2xl bg-slate-900 p-4">
        <Stat label="Elev gain" value={`+${Math.round(snap.elevationGainMeters)}`} unit="m" />
        <Stat
          label="Altitude"
          value={snap.currentAltitudeMeters == null ? '—' : String(Math.round(snap.currentAltitudeMeters))}
          unit="m"
        />
        <Stat label="Last km" value={formatPace(snap.lastKmPaceSecPerKm)} unit="/km" />
      </div>
    </>
  );
}

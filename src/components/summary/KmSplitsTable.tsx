import type { KmSplit } from '../../types/workout';
import { formatDuration, formatPace } from '../../utils/formatters';
import { STEP_STYLE } from '../ui';

export default function KmSplitsTable({ splits }: { splits: KmSplit[] }) {
  if (splits.length === 0) return <div className="text-sm text-slate-400">No full kilometer recorded.</div>;
  const paces = splits.map((s) => s.avgPaceSecPerKm).filter((p) => p > 0);
  const fastest = Math.min(...paces);
  const slowest = Math.max(...paces);
  let cum = 0;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm tabular-nums">
        <thead className="text-left text-xs uppercase text-slate-400">
          <tr>
            <th className="py-1 pr-2">Km</th>
            <th className="pr-2">Pace</th>
            <th className="pr-2">Time</th>
            <th className="pr-2">Cum.</th>
            <th className="pr-2">Elev</th>
            <th>Type</th>
          </tr>
        </thead>
        <tbody>
          {splits.map((s) => {
            cum += s.durationSeconds;
            const range = slowest - fastest || 1;
            const width = 100 - ((s.avgPaceSecPerKm - fastest) / range) * 60; // faster = longer
            const st = STEP_STYLE[s.primaryStepKind];
            return (
              <tr key={s.kmNumber} className="border-t border-slate-800 align-top">
                <td className="py-2 pr-2 font-semibold">
                  {s.kmNumber}
                  {s.distanceMeters < 999 && <span className="text-xs text-slate-400"> ({(s.distanceMeters / 1000).toFixed(2)})</span>}
                </td>
                <td className="pr-2">
                  <div className="font-semibold">{formatPace(s.avgPaceSecPerKm)}</div>
                  <div className="mt-1 h-1.5 rounded-full bg-slate-800">
                    <div className="h-full rounded-full" style={{ width: `${width}%`, background: st.hex }} />
                  </div>
                </td>
                <td className="pr-2">{formatDuration(s.durationSeconds)}</td>
                <td className="pr-2">{formatDuration(cum)}</td>
                <td className="pr-2">
                  +{Math.round(s.elevationGainMeters)}/-{Math.round(s.elevationLossMeters)}
                </td>
                <td className={st.text}>{st.label}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

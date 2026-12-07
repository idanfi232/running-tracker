import type { ExecutedStepSummary } from '../../types/workout';
import { formatDuration, formatMeters, formatPace } from '../../utils/formatters';
import { STEP_STYLE } from '../ui';

export default function StepBreakdownTable({ steps }: { steps: ExecutedStepSummary[] }) {
  if (steps.length === 0) return <div className="text-sm text-slate-400">Free run — no structured steps.</div>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm tabular-nums">
        <thead className="text-left text-xs uppercase text-slate-400">
          <tr>
            <th className="py-1 pr-2">Step</th>
            <th className="pr-2">Dist</th>
            <th className="pr-2">Time</th>
            <th className="pr-2">Pace</th>
            <th>Elev</th>
          </tr>
        </thead>
        <tbody>
          {steps.map((s) => (
            <tr key={s.stepIndex} className="border-t border-slate-800">
              <td className={`py-2 pr-2 font-semibold ${STEP_STYLE[s.kind].text}`}>{s.label}</td>
              <td className="pr-2">{formatMeters(s.actualDistanceMeters)}</td>
              <td className="pr-2">{formatDuration(s.actualDurationSeconds)}</td>
              <td className="pr-2">{formatPace(s.avgPaceSecPerKm)}</td>
              <td>+{Math.round(s.elevationGainMeters)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

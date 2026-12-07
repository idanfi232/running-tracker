import type { RunRecord } from '../../types/workout';
import { formatDuration, formatKm, formatPace } from '../../utils/formatters';
import { CategoryBadge, Card, Stat } from '../ui';
import KmSplitsTable from './KmSplitsTable';
import RouteMap from './RouteMap';
import StepBreakdownTable from './StepBreakdownTable';

export default function RunSummaryView({ run }: { run: RunRecord }) {
  const fullSplits = run.kmSplits.filter((s) => s.distanceMeters >= 999);
  const best = fullSplits.length ? Math.min(...fullSplits.map((s) => s.avgPaceSecPerKm)) : null;
  const d = new Date(run.startedAt);
  return (
    <div className="space-y-3">
      <div>
        <div className="text-xl font-bold">{run.planName}</div>
        <div className="flex items-center gap-2 text-sm text-slate-400">
          <CategoryBadge category={run.category} />
          {d.toLocaleDateString()} {d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </div>
      </div>
      <Card className="grid grid-cols-2 gap-x-4 gap-y-4">
        <Stat big label="Distance" value={formatKm(run.totalDistanceMeters)} unit="km" />
        <Stat big label="Time" value={formatDuration(run.totalDurationSeconds)} />
        <Stat label="Avg pace" value={formatPace(run.avgPaceSecPerKm)} unit="/km" />
        <Stat label="Best km" value={formatPace(best)} unit="/km" />
        <Stat label="Elev gain" value={`+${Math.round(run.elevationGainMeters)}`} unit="m" />
        <Stat label="Elev loss" value={`-${Math.round(run.elevationLossMeters)}`} unit="m" />
      </Card>
      <div className="text-xs text-slate-500">Elevation from GPS altitude (approximate).</div>
      <RouteMap run={run} />
      <Card>
        <h2 className="mb-2 font-bold">Kilometer splits</h2>
        <KmSplitsTable splits={run.kmSplits} />
      </Card>
      <Card>
        <h2 className="mb-2 font-bold">Step breakdown</h2>
        <StepBreakdownTable steps={run.stepSummaries} />
      </Card>
    </div>
  );
}

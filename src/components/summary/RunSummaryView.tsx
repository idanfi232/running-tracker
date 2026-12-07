import { displayPlanName, useI18n } from '../../i18n';
import type { RunRecord } from '../../types/workout';
import { formatDuration, formatKm, formatPace } from '../../utils/formatters';
import { CategoryBadge, Card, Stat } from '../ui';
import KmSplitsTable from './KmSplitsTable';
import RouteMap from './RouteMap';
import StepBreakdownTable from './StepBreakdownTable';

export default function RunSummaryView({ run }: { run: RunRecord }) {
  const { t, locale } = useI18n();
  const fullSplits = run.kmSplits.filter((s) => s.distanceMeters >= 999);
  const best = fullSplits.length ? Math.min(...fullSplits.map((s) => s.avgPaceSecPerKm)) : null;
  const d = new Date(run.startedAt);
  const name = run.planId ? displayPlanName(t, run.planId, run.planName) : t('freeRun');
  const perKm = t('unit.perKm');
  return (
    <div className="space-y-3">
      <div>
        <div className="text-xl font-bold">{name}</div>
        <div className="flex items-center gap-2 text-sm text-slate-400">
          <CategoryBadge category={run.category} />
          {run.simulated && <span className="text-xs font-bold text-amber-300">{t('sim')}</span>}
          {d.toLocaleDateString(locale)} {d.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })}
        </div>
      </div>
      <Card className="grid grid-cols-2 gap-2 !p-2">
        <Stat big label={t('m.distance')} value={formatKm(run.totalDistanceMeters)} unit={t('unit.km')} />
        <Stat big label={t('m.time')} value={formatDuration(run.totalDurationSeconds)} />
        <Stat label={t('m.avgPace')} value={formatPace(run.avgPaceSecPerKm)} unit={perKm} />
        <Stat label={t('s.bestKm')} value={formatPace(best)} unit={perKm} />
        <Stat label={t('m.elevGain')} value={`+${Math.round(run.elevationGainMeters)}`} unit={t('unit.m')} />
        <Stat label={t('m.elevLoss')} value={`-${Math.round(run.elevationLossMeters)}`} unit={t('unit.m')} />
      </Card>
      <div className="text-xs text-slate-500">{t('s.elevNote')}</div>
      <RouteMap run={run} />
      <Card>
        <h2 className="mb-2 font-bold">{t('s.splits')}</h2>
        <KmSplitsTable splits={run.kmSplits} />
      </Card>
      <Card>
        <h2 className="mb-2 font-bold">{t('s.steps')}</h2>
        <StepBreakdownTable steps={run.stepSummaries} />
      </Card>
    </div>
  );
}

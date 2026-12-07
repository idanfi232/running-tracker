import { stepName, useI18n } from '../../i18n';
import type { ExecutedStepSummary } from '../../types/workout';
import { formatDuration, formatMeters, formatPace } from '../../utils/formatters';
import { Ltr, STEP_STYLE } from '../ui';

export default function StepBreakdownTable({ steps }: { steps: ExecutedStepSummary[] }) {
  const { t } = useI18n();
  if (steps.length === 0) return <div className="text-sm text-slate-400">{t('s.noSteps')}</div>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm tabular-nums">
        <thead className="text-start text-xs uppercase text-slate-400">
          <tr>
            <th className="py-1 pe-2 text-start">{t('th.step')}</th>
            <th className="pe-2 text-start">{t('th.dist')}</th>
            <th className="pe-2 text-start">{t('th.time')}</th>
            <th className="pe-2 text-start">{t('th.pace')}</th>
            <th className="text-start">{t('th.elev')}</th>
          </tr>
        </thead>
        <tbody>
          {steps.map((s) => (
            <tr key={s.stepIndex} className="border-t border-slate-800">
              <td className={`py-2 pe-2 font-semibold ${STEP_STYLE[s.kind].text}`}>{stepName(t, s)}</td>
              <td className="pe-2">
                <Ltr>{formatMeters(s.actualDistanceMeters, t('unit.km'), t('unit.m'))}</Ltr>
              </td>
              <td className="pe-2">
                <Ltr>{formatDuration(s.actualDurationSeconds)}</Ltr>
              </td>
              <td className="pe-2">
                <Ltr>{formatPace(s.avgPaceSecPerKm)}</Ltr>
              </td>
              <td>
                <Ltr>+{Math.round(s.elevationGainMeters)}</Ltr>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

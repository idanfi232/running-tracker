import type { KmSplit } from '../../types/workout';
import { formatDuration, formatPace } from '../../utils/formatters';
import { useI18n } from '../../i18n';
import { Ltr, STEP_STYLE } from '../ui';

export default function KmSplitsTable({ splits }: { splits: KmSplit[] }) {
  const { t } = useI18n();
  if (splits.length === 0) return <div className="text-sm text-slate-400">{t('s.noSplits')}</div>;
  const paces = splits.map((s) => s.avgPaceSecPerKm).filter((p) => p > 0);
  const fastest = Math.min(...paces);
  const slowest = Math.max(...paces);
  let cum = 0;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm tabular-nums">
        <thead className="text-start text-xs uppercase text-slate-400">
          <tr>
            <th className="py-1 pe-2">{t('th.km')}</th>
            <th className="pe-2">{t('th.pace')}</th>
            <th className="pe-2">{t('th.time')}</th>
            <th className="pe-2">{t('th.cum')}</th>
            <th className="pe-2">{t('th.elev')}</th>
            <th>{t('th.type')}</th>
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
                <td className="py-2 pe-2 font-semibold">
                  {s.kmNumber}
                  {s.distanceMeters < 999 && <span className="text-xs text-slate-400"> ({(s.distanceMeters / 1000).toFixed(2)})</span>}
                </td>
                <td className="pe-2">
                  <div className="font-semibold"><Ltr>{formatPace(s.avgPaceSecPerKm)}</Ltr></div>
                  <div className="mt-1 h-1.5 rounded-full bg-slate-800" dir="ltr">
                    <div className="h-full rounded-full" style={{ width: `${width}%`, background: st.hex }} />
                  </div>
                </td>
                <td className="pe-2"><Ltr>{formatDuration(s.durationSeconds)}</Ltr></td>
                <td className="pe-2"><Ltr>{formatDuration(cum)}</Ltr></td>
                <td className="pe-2">
                  <Ltr>+{Math.round(s.elevationGainMeters)}/-{Math.round(s.elevationLossMeters)}</Ltr>
                </td>
                <td className={st.text}>{t(`stepKind.${s.primaryStepKind}`)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

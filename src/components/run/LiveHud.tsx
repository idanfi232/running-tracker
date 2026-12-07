import { useI18n } from '../../i18n';
import type { RunSnapshot } from '../../engine/workoutRunner';
import { formatClock, formatDuration, formatKm, formatMeters, formatPace } from '../../utils/formatters';
import { Ltr, STEP_STYLE, Stat } from '../ui';

export function GpsBadge({ accuracy }: { accuracy: number | null }) {
  const { t } = useI18n();
  const g =
    accuracy == null
      ? { text: t('gps.acquiring'), cls: 'bg-amber-500/20 text-amber-300' }
      : accuracy <= 12
        ? { text: t('gps.good'), cls: 'bg-emerald-500/20 text-emerald-300' }
        : { text: t('gps.weak'), cls: 'bg-rose-500/20 text-rose-300' };
  return <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${g.cls}`}>{g.text}</span>;
}

export function ActiveStepCard({ snap, compact = false }: { snap: RunSnapshot; compact?: boolean }) {
  const { t } = useI18n();
  const s = snap.step;
  if (!s) {
    return (
      <div className="rounded-2xl bg-slate-900 p-4">
        <div className="text-sm font-bold tracking-widest text-emerald-300">{t('freeRun')}</div>
        <div className="mt-1 text-slate-400">{t('freeRunDesc')}</div>
      </div>
    );
  }
  const st = STEP_STYLE[s.step.kind];
  const isDist = s.step.targetType === 'distance';
  const fmt = (v: number) =>
    isDist ? formatMeters(v, t('unit.km'), t('unit.m')) : formatClock(v);
  return (
    <div className={`rounded-2xl ${compact ? 'px-3 py-2' : 'p-4'} ${st.bg}`}>
      <div className="flex items-center justify-between">
        <span className={`font-extrabold tracking-widest ${compact ? 'text-base' : 'text-lg'} ${st.text}`}>{t(`stepKind.${s.step.kind}`)}</span>
        {s.step.totalReps && s.step.totalReps > 1 && (
          <span className="rounded-full bg-slate-950/50 px-3 py-1 text-sm font-bold">
            {t('rep', { a: s.step.repNumber ?? 1, b: s.step.totalReps })}
          </span>
        )}
      </div>
      <div className={`flex items-end justify-between ${compact ? 'mt-0.5' : 'mt-2'}`}>
        <div className={`font-black tabular-nums ${compact ? 'text-3xl' : 'text-4xl'}`}>
          <Ltr>{isDist ? `${(s.remaining / 1000).toFixed(2)} ${t('unit.km')}` : formatClock(s.remaining)}</Ltr>
          <span className="ms-2 text-base font-medium text-slate-300">{t('left')}</span>
        </div>
        <div className="text-end">
          <div className="text-xs uppercase text-slate-400">{t('stepPace')}</div>
          <div className={`font-bold tabular-nums ${compact ? 'text-xl' : 'text-2xl'}`}>
            <Ltr>{formatPace(s.paceSecPerKm)}</Ltr>
          </div>
        </div>
      </div>
      <div className={`overflow-hidden rounded-full bg-slate-950/60 ${compact ? 'mt-1.5 h-2.5' : 'mt-3 h-4'}`} dir="ltr">
        <div className={`h-full ${st.bar} transition-[width] duration-300`} style={{ width: `${s.progress * 100}%` }} />
      </div>
      <div className="mt-1 text-xs text-slate-400">
        {t('stepOf', { i: s.index + 1, n: s.total, t: fmt(s.step.targetValue) })}
        {s.step.kind === 'rest' && s.step.restMode ? ` · ${t(`rest.${s.step.restMode}`)}` : ''}
      </div>
    </div>
  );
}

export function MetricsGrid({ snap, compact = false }: { snap: RunSnapshot; compact?: boolean }) {
  const { t } = useI18n();
  const perKm = t('unit.perKm');
  return (
    <>
      <div className={`grid grid-cols-2 gap-1.5 rounded-2xl bg-slate-900 ${compact ? 'p-1.5' : 'p-2'}`}>
        <Stat big compact={compact} label={t('m.distance')} value={formatKm(snap.totalDistanceMeters)} unit={t('unit.km')} />
        <Stat big compact={compact} label={t('m.time')} value={formatDuration(snap.totalElapsedSeconds)} />
        <Stat big compact={compact} label={t('m.pace')} value={formatPace(snap.currentPaceSecPerKm)} unit={perKm} />
        <Stat big compact={compact} label={t('m.avgPace')} value={formatPace(snap.avgPaceSecPerKm)} unit={perKm} />
      </div>
      <div className={`grid grid-cols-3 gap-1.5 rounded-2xl bg-slate-900 ${compact ? 'p-1.5' : 'p-2'}`}>
        <Stat compact={compact} label={t('m.elevGain')} value={`+${Math.round(snap.elevationGainMeters)}`} unit={t('unit.m')} />
        <Stat
          compact={compact}
          label={t('m.altitude')}
          value={snap.currentAltitudeMeters == null ? '—' : String(Math.round(snap.currentAltitudeMeters))}
          unit={t('unit.m')}
        />
        <Stat compact={compact} label={t('m.lastKm')} value={formatPace(snap.lastKmPaceSecPerKm)} unit={perKm} />
      </div>
    </>
  );
}

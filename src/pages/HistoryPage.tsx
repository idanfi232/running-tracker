import { useMemo, useState } from 'react';
import { CATEGORIES, CategoryBadge, Card, ConfirmDialog, Ltr, Toast } from '../components/ui';
import { deleteRun, listRuns } from '../db/database';
import { useLive } from '../hooks/useLive';
import { displayPlanName, useI18n } from '../i18n';
import type { RunRecord, WorkoutCategory } from '../types/workout';
import { formatDuration, formatKm, formatPace } from '../utils/formatters';

export default function HistoryPage({ onOpen }: { onOpen: (id: string) => void }) {
  const { t, locale } = useI18n();
  const runs = useLive(() => listRuns(), [] as RunRecord[]);
  const [cat, setCat] = useState<WorkoutCategory | 'all'>('all');
  const [plan, setPlan] = useState('all');
  const [toDelete, setToDelete] = useState<RunRecord | null>(null);
  const [toast, setToast] = useState<string | null>(null);


  // Group by the displayed (localised) workout name so the filter reads naturally.
  const nameOf = (r: RunRecord) => (r.planId ? displayPlanName(t, r.planId, r.planName) : t('freeRun'));
  const planNames = useMemo(() => [...new Set(runs.map(nameOf))], [runs, t]); // eslint-disable-line react-hooks/exhaustive-deps
  const shown = runs.filter((r) => (cat === 'all' || r.category === cat) && (plan === 'all' || nameOf(r) === plan));
  const chip = (active: boolean) =>
    `shrink-0 rounded-full px-3 py-1.5 text-sm font-semibold ${active ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800'}`;

  return (
    <div className="mx-auto max-w-md space-y-3 p-4 pb-24">
      <h1 className="text-2xl font-bold">{t('h.title')}</h1>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4">
        {(['all', ...CATEGORIES] as const).map((c) => (
          <button key={c} className={chip(cat === c)} onClick={() => setCat(c)}>
            {c === 'all' ? t('h.all') : t(`cat.${c}`)}
          </button>
        ))}
      </div>
      <select className="w-full rounded-lg bg-slate-800 px-3 py-2" value={plan} onChange={(e) => setPlan(e.target.value)}>
        <option value="all">{t('h.allWorkouts')}</option>
        {planNames.map((n) => (
          <option key={n}>{n}</option>
        ))}
      </select>

      {plan !== 'all' && shown.length > 1 && (
        <Card>
          <h2 className="mb-2 font-bold">{t('h.compare', { name: plan })}</h2>
          <table className="w-full text-sm tabular-nums">
            <thead className="text-xs uppercase text-slate-400">
              <tr>
                <th className="text-start">{t('th.date')}</th>
                <th className="text-start">{t('unit.km')}</th>
                <th className="text-start">{t('th.time')}</th>
                <th className="text-start">{t('th.avg')}</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id} className="border-t border-slate-800">
                  <td className="py-1.5">{new Date(r.startedAt).toLocaleDateString(locale)}</td>
                  <td><Ltr>{formatKm(r.totalDistanceMeters)}</Ltr></td>
                  <td><Ltr>{formatDuration(r.totalDurationSeconds)}</Ltr></td>
                  <td><Ltr>{formatPace(r.avgPaceSecPerKm)}</Ltr></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {shown.length === 0 && <div className="py-10 text-center text-slate-400">{t('h.none')}</div>}
      {shown.map((r) => (
        <Card key={r.id} className="space-y-1">
          <button className="w-full text-start" onClick={() => onOpen(r.id)}>
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold">{nameOf(r)}</span>
              <span className="flex items-center gap-2">
                {r.simulated && <span className="text-xs font-bold text-amber-300">{t('sim')}</span>}
                <CategoryBadge category={r.category} />
              </span>
            </div>
            <div className="text-sm text-slate-400">{new Date(r.startedAt).toLocaleString(locale)}</div>
            <div className="mt-1 flex gap-4 text-sm tabular-nums">
              <span><Ltr>{formatKm(r.totalDistanceMeters)}</Ltr> {t('unit.km')}</span>
              <Ltr>{formatDuration(r.totalDurationSeconds)}</Ltr>
              <span><Ltr>{formatPace(r.avgPaceSecPerKm)}</Ltr> {t('unit.perKm')}</span>
            </div>
          </button>
          <button className="text-xs text-slate-500 underline" onClick={() => setToDelete(r)}>
            {t('h.delete')}
          </button>
        </Card>
      ))}
      {toDelete && (
        <ConfirmDialog
          title={t('h.deleteTitle')}
          message={t('h.deleteMsg', { name: nameOf(toDelete), date: new Date(toDelete.startedAt).toLocaleDateString(locale) })}
          confirmLabel={t('h.delete')}
          cancelLabel={t('f.cancel')}
          onCancel={() => setToDelete(null)}
          onConfirm={async () => {
            await deleteRun(toDelete.id);
            setToDelete(null);
            setToast(t('h.deleted'));
            window.setTimeout(() => setToast(null), 2500);
          }}
        />
      )}
      <Toast message={toast} />
    </div>
  );
}

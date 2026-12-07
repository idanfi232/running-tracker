import { useEffect, useMemo, useState } from 'react';
import { CATEGORIES, CategoryBadge, Card } from '../components/ui';
import { deleteRun, listRuns } from '../db/database';
import type { RunRecord, WorkoutCategory } from '../types/workout';
import { formatDuration, formatKm, formatPace } from '../utils/formatters';

export default function HistoryPage({ onOpen }: { onOpen: (id: string) => void }) {
  const [runs, setRuns] = useState<RunRecord[]>([]);
  const [cat, setCat] = useState<WorkoutCategory | 'all'>('all');
  const [plan, setPlan] = useState('all');

  const refresh = () => listRuns().then(setRuns);
  useEffect(() => {
    void refresh();
  }, []);

  const planNames = useMemo(() => [...new Set(runs.map((r) => r.planName))], [runs]);
  const shown = runs.filter((r) => (cat === 'all' || r.category === cat) && (plan === 'all' || r.planName === plan));
  const chip = (active: boolean) =>
    `shrink-0 rounded-full px-3 py-1.5 text-sm font-semibold ${active ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800'}`;

  return (
    <div className="mx-auto max-w-md space-y-3 p-4 pb-24">
      <h1 className="text-2xl font-bold">History</h1>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4">
        {(['all', ...CATEGORIES] as const).map((c) => (
          <button key={c} className={chip(cat === c)} onClick={() => setCat(c)}>{c}</button>
        ))}
      </div>
      <select className="w-full rounded-lg bg-slate-800 px-3 py-2" value={plan} onChange={(e) => setPlan(e.target.value)}>
        <option value="all">All workouts</option>
        {planNames.map((n) => <option key={n}>{n}</option>)}
      </select>

      {plan !== 'all' && shown.length > 1 && (
        <Card>
          <h2 className="mb-2 font-bold">Compare — {plan}</h2>
          <table className="w-full text-sm tabular-nums">
            <thead className="text-left text-xs uppercase text-slate-400">
              <tr><th>Date</th><th>Km</th><th>Time</th><th>Avg</th></tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id} className="border-t border-slate-800">
                  <td className="py-1.5">{new Date(r.startedAt).toLocaleDateString()}</td>
                  <td>{formatKm(r.totalDistanceMeters)}</td>
                  <td>{formatDuration(r.totalDurationSeconds)}</td>
                  <td>{formatPace(r.avgPaceSecPerKm)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {shown.length === 0 && <div className="py-10 text-center text-slate-400">No runs yet.</div>}
      {shown.map((r) => (
        <Card key={r.id} className="space-y-1">
          <button className="w-full text-left" onClick={() => onOpen(r.id)}>
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold">{r.planName}</span>
              <CategoryBadge category={r.category} />
            </div>
            <div className="text-sm text-slate-400">{new Date(r.startedAt).toLocaleString()}</div>
            <div className="mt-1 flex gap-4 text-sm tabular-nums">
              <span>{formatKm(r.totalDistanceMeters)} km</span>
              <span>{formatDuration(r.totalDurationSeconds)}</span>
              <span>{formatPace(r.avgPaceSecPerKm)} /km</span>
            </div>
          </button>
          <button
            className="text-xs text-slate-500 underline"
            onClick={async () => {
              if (confirm('Delete this run?')) {
                await deleteRun(r.id);
                void refresh();
              }
            }}
          >
            Delete
          </button>
        </Card>
      ))}
    </div>
  );
}

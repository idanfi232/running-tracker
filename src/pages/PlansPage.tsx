import { useEffect, useState } from 'react';
import PlanForm from '../components/plan/PlanForm';
import { CategoryBadge, Card, btnGhost, btnPrimary } from '../components/ui';
import { deletePlan, listPlans, savePlan } from '../db/database';
import { audio } from '../engine/audioAlerts';
import { flattenPlan } from '../engine/flattenPlan';
import type { RunMode } from '../hooks/useRunSession';
import type { WorkoutPlan } from '../types/workout';
import { formatMeters } from '../utils/formatters';

export interface StartRequest {
  plan: WorkoutPlan | null;
  mode: RunMode;
  simSpeed: number;
}

const blankPlan = (): WorkoutPlan => {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    name: '',
    category: 'intervals',
    alertIntervalMeters: 1000,
    warmup: { enabled: true, targetType: 'distance', targetValue: 1000 },
    work: { targetType: 'distance', targetValue: 1000 },
    rest: { enabled: true, targetType: 'distance', targetValue: 100, restMode: 'easy_jog' },
    repetitions: 5,
    cooldown: { enabled: true, targetType: 'distance', targetValue: 1000 },
    createdAt: now,
    updatedAt: now,
  };
};

function describe(p: WorkoutPlan): string {
  const t = (type: string, v: number) => (type === 'distance' ? formatMeters(v) : `${v}s`);
  const parts: string[] = [];
  if (p.warmup.enabled) parts.push(`${t(p.warmup.targetType, p.warmup.targetValue)} warm-up`);
  const rest = p.rest.enabled && p.repetitions > 1 ? ` + ${t(p.rest.targetType, p.rest.targetValue)} rest` : '';
  parts.push(`${p.repetitions}× (${t(p.work.targetType, p.work.targetValue)}${rest})`);
  if (p.cooldown.enabled) parts.push(`${t(p.cooldown.targetType, p.cooldown.targetValue)} cool-down`);
  return parts.join(' → ');
}

export default function PlansPage({ onStart }: { onStart: (r: StartRequest) => void }) {
  const [plans, setPlans] = useState<WorkoutPlan[]>([]);
  const [editing, setEditing] = useState<WorkoutPlan | null>(null);
  const [useSim, setUseSim] = useState(() => localStorage.getItem('rt.sim') !== '0');
  const [simSpeed, setSimSpeed] = useState(5);

  const refresh = () => listPlans().then(setPlans);
  useEffect(() => {
    void refresh();
  }, []);

  const start = (plan: WorkoutPlan | null) => {
    audio.unlock(); // user gesture: lets mobile browsers play chime + speech
    onStart({ plan, mode: useSim ? 'sim' : 'gps', simSpeed });
  };

  if (editing) {
    return (
      <div className="mx-auto max-w-md p-4 pb-24">
        <h1 className="mb-4 text-2xl font-bold">{editing.name ? 'Edit workout' : 'New workout'}</h1>
        <PlanForm
          initial={editing}
          onCancel={() => setEditing(null)}
          onSave={async (p) => {
            await savePlan(p);
            setEditing(null);
            void refresh();
          }}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md space-y-3 p-4 pb-24">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Workouts</h1>
        <button className={btnPrimary} onClick={() => setEditing(blankPlan())}>+ New</button>
      </div>

      <Card className="space-y-2">
        <label className="flex items-center justify-between font-semibold">
          <span>Simulator (no GPS needed)</span>
          <input
            type="checkbox"
            className="h-6 w-6 accent-amber-400"
            checked={useSim}
            onChange={(e) => {
              setUseSim(e.target.checked);
              localStorage.setItem('rt.sim', e.target.checked ? '1' : '0');
            }}
          />
        </label>
        {useSim ? (
          <div className="flex gap-2">
            {[1, 5, 20].map((s) => (
              <button key={s} onClick={() => setSimSpeed(s)} className={`flex-1 rounded-lg py-2 font-bold ${simSpeed === s ? 'bg-amber-400 text-slate-950' : 'bg-slate-800'}`}>
                {s}x
              </button>
            ))}
          </div>
        ) : (
          <div className="text-sm text-slate-400">Uses real GPS — needs HTTPS (or localhost) and location permission.</div>
        )}
      </Card>

      <button className={`${btnGhost} w-full`} onClick={() => start(null)}>Start free run</button>

      {plans.map((p) => (
        <Card key={p.id} className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="text-lg font-bold">{p.name}</div>
            <CategoryBadge category={p.category} />
          </div>
          <div className="text-sm text-slate-400">{describe(p)}</div>
          <div className="text-xs text-slate-500">{flattenPlan(p).length} steps</div>
          <div className="flex gap-2">
            <button className={`${btnPrimary} flex-1`} onClick={() => start(p)}>Start</button>
            <button className={btnGhost} onClick={() => setEditing(p)}>Edit</button>
            <button
              className={btnGhost}
              onClick={async () => {
                const now = new Date().toISOString();
                await savePlan({ ...p, id: crypto.randomUUID(), name: `${p.name} (copy)`, createdAt: now, updatedAt: now });
                void refresh();
              }}
            >
              Copy
            </button>
            <button
              className={btnGhost}
              onClick={async () => {
                if (confirm(`Delete "${p.name}"?`)) {
                  await deletePlan(p.id);
                  void refresh();
                }
              }}
            >
              ✕
            </button>
          </div>
        </Card>
      ))}
    </div>
  );
}

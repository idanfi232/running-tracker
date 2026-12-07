import { useEffect, useState } from 'react';
import PlanForm from '../components/plan/PlanForm';
import { CategoryBadge, Card, btnGhost, btnPrimary } from '../components/ui';
import { deletePlan, listPlans, savePlan } from '../db/database';
import { audio } from '../engine/audioAlerts';
import { displayPlanName, stepName, useI18n, type TFn } from '../i18n';
import { flattenPlan } from '../engine/flattenPlan';
import type { RunMode } from '../hooks/useRunSession';
import type { CustomStep, WorkoutPlan } from '../types/workout';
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
    warmup: { enabled: false, targetType: 'distance', targetValue: 0 },
    work: { targetType: 'distance', targetValue: 1000 },
    rest: { enabled: false, targetType: 'distance', targetValue: 0 },
    repetitions: 1,
    cooldown: { enabled: false, targetType: 'distance', targetValue: 0 },
    steps: [], // new workouts start empty; the user adds steps from the dropdown
    createdAt: now,
    updatedAt: now,
  };
};

function describe(p: WorkoutPlan, t: TFn, arrow: string): string {
  const f = (type: string, v: number) =>
    type === 'distance' ? formatMeters(v, t('unit.km'), t('unit.m')) : `${v}${t('unit.sec')}`;
  const parts: string[] = [];
  if (p.steps && p.steps.length > 0) {
    const leaf = (c: CustomStep) => `${f(c.targetType, c.targetValue)} ${stepName(t, { kind: c.kind })}`;
    return p.steps
      .map((c) => (c.kind === 'repeat' ? `${c.repetitions}× (${c.steps.map(leaf).join(' + ')})` : leaf(c)))
      .join(arrow);
  }
  if (p.warmup.enabled) parts.push(`${f(p.warmup.targetType, p.warmup.targetValue)} ${t('p.warmupWord')}`);
  const rest = p.rest.enabled && p.repetitions > 1 ? ` + ${f(p.rest.targetType, p.rest.targetValue)} ${t('p.restWord')}` : '';
  parts.push(`${p.repetitions}× (${f(p.work.targetType, p.work.targetValue)}${rest})`);
  if (p.cooldown.enabled) parts.push(`${f(p.cooldown.targetType, p.cooldown.targetValue)} ${t('p.cooldownWord')}`);
  return parts.join(arrow);
}

export default function PlansPage({ onStart }: { onStart: (r: StartRequest) => void }) {
  const { t, lang } = useI18n();
  const arrow = lang === 'he' ? ' ← ' : ' → ';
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
      <div className="mx-auto max-w-md p-4 pb-32">
        <h1 className="mb-4 text-2xl font-bold">{editing.name ? t('p.edit') : t('p.new')}</h1>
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
        <h1 className="text-2xl font-bold">{t('p.title')}</h1>
        <button className={btnPrimary} onClick={() => setEditing(blankPlan())}>{t('p.newBtn')}</button>
      </div>

      <Card className="space-y-2">
        <label className="flex items-center justify-between font-semibold">
          <span>{t('p.sim')}</span>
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
          <div className="text-sm text-slate-400">{t('p.gpsNote')}</div>
        )}
      </Card>

      <button className={`${btnGhost} w-full`} onClick={() => start(null)}>{t('p.startFree')}</button>

      {plans.map((p) => (
        <Card key={p.id} className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="text-lg font-bold">{displayPlanName(t, p.id, p.name)}</div>
            <CategoryBadge category={p.category} />
          </div>
          <div className="text-sm text-slate-400">{describe(p, t, arrow)}</div>
          <div className="text-xs text-slate-500">{flattenPlan(p).length} {t('p.steps')}</div>
          <div className="flex gap-2">
            <button className={`${btnPrimary} flex-1`} onClick={() => start(p)}>{t('p.start')}</button>
            <button className={btnGhost} onClick={() => setEditing({ ...p, name: displayPlanName(t, p.id, p.name) })}>{t('p.editBtn')}</button>
            <button
              className={btnGhost}
              onClick={async () => {
                const now = new Date().toISOString();
                await savePlan({ ...p, id: crypto.randomUUID(), name: `${displayPlanName(t, p.id, p.name)} (${t('p.copySuffix')})`, createdAt: now, updatedAt: now });
                void refresh();
              }}
            >
              {t('p.copy')}
            </button>
            <button
              className={btnGhost}
              onClick={async () => {
                if (confirm(t('p.confirmDelete', { name: displayPlanName(t, p.id, p.name) }))) {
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

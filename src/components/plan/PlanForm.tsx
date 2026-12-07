import { useState } from 'react';
import type { RestMode, StepConfig, TargetType, WorkoutCategory, WorkoutPlan } from '../../types/workout';
import { CATEGORIES, btnGhost, btnPrimary } from '../ui';

const input = 'w-full rounded-lg bg-slate-800 px-3 py-2 text-base';
const label = 'text-xs uppercase tracking-wide text-slate-400';

function Target({
  type,
  value,
  onChange,
}: {
  type: TargetType;
  value: number;
  onChange: (t: TargetType, v: number) => void;
}) {
  return (
    <div className="flex gap-2">
      <select
        className={`${input} !w-28`}
        value={type}
        onChange={(e) => onChange(e.target.value as TargetType, e.target.value === 'distance' ? 1000 : 60)}
      >
        <option value="distance">Distance</option>
        <option value="duration">Time</option>
      </select>
      <div className="relative flex-1">
        <input
          className={input}
          type="number"
          min={1}
          inputMode="numeric"
          value={value}
          onChange={(e) => onChange(type, Number(e.target.value))}
        />
        <span className="pointer-events-none absolute right-3 top-2.5 text-sm text-slate-400">
          {type === 'distance' ? 'm' : 'sec'}
        </span>
      </div>
    </div>
  );
}

function Toggle({ on, onChange, children }: { on: boolean; onChange: (v: boolean) => void; children: string }) {
  return (
    <label className="flex items-center gap-2 text-base font-semibold">
      <input type="checkbox" className="h-5 w-5 accent-emerald-500" checked={on} onChange={(e) => onChange(e.target.checked)} />
      {children}
    </label>
  );
}

export default function PlanForm({
  initial,
  onSave,
  onCancel,
}: {
  initial: WorkoutPlan;
  onSave: (p: WorkoutPlan) => void;
  onCancel: () => void;
}) {
  const [p, setP] = useState<WorkoutPlan>(initial);
  const set = (patch: Partial<WorkoutPlan>) => setP((x) => ({ ...x, ...patch }));
  const setStep = (key: 'warmup' | 'rest' | 'cooldown', patch: Partial<StepConfig>) =>
    setP((x) => ({ ...x, [key]: { ...x[key], ...patch } }));

  const valid =
    p.name.trim().length > 0 &&
    p.repetitions >= 1 &&
    p.work.targetValue > 0 &&
    (!p.warmup.enabled || p.warmup.targetValue > 0) &&
    (!p.rest.enabled || p.rest.targetValue > 0) &&
    (!p.cooldown.enabled || p.cooldown.targetValue > 0);

  return (
    <div className="space-y-4">
      <div>
        <div className={label}>Name</div>
        <input className={input} value={p.name} onChange={(e) => set({ name: e.target.value })} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <div className={label}>Category</div>
          <select className={input} value={p.category} onChange={(e) => set({ category: e.target.value as WorkoutCategory })}>
            {CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
        <div>
          <div className={label}>Alert every (m, 0 = off)</div>
          <input
            className={input}
            type="number"
            min={0}
            value={p.alertIntervalMeters}
            onChange={(e) => set({ alertIntervalMeters: Number(e.target.value) })}
          />
        </div>
      </div>

      <div className="space-y-2 rounded-xl bg-slate-900 p-3">
        <Toggle on={p.warmup.enabled} onChange={(v) => setStep('warmup', { enabled: v })}>Warm-up</Toggle>
        {p.warmup.enabled && (
          <Target type={p.warmup.targetType} value={p.warmup.targetValue} onChange={(t, v) => setStep('warmup', { targetType: t, targetValue: v })} />
        )}
      </div>

      <div className="space-y-2 rounded-xl bg-slate-900 p-3">
        <div className="font-semibold">Repeat block</div>
        <div>
          <div className={label}>Repetitions</div>
          <input
            className={input}
            type="number"
            min={1}
            value={p.repetitions}
            onChange={(e) => set({ repetitions: Math.max(1, Math.floor(Number(e.target.value))) })}
          />
        </div>
        <div className={label}>Work</div>
        <Target type={p.work.targetType} value={p.work.targetValue} onChange={(t, v) => set({ work: { ...p.work, targetType: t, targetValue: v } })} />
        <Toggle on={p.rest.enabled} onChange={(v) => setStep('rest', { enabled: v })}>Rest between reps</Toggle>
        {p.rest.enabled && (
          <>
            <Target type={p.rest.targetType} value={p.rest.targetValue} onChange={(t, v) => setStep('rest', { targetType: t, targetValue: v })} />
            <select className={input} value={p.rest.restMode ?? 'easy_jog'} onChange={(e) => setStep('rest', { restMode: e.target.value as RestMode })}>
              <option value="easy_jog">Easy jog</option>
              <option value="walk">Walk</option>
              <option value="stand">Stand</option>
            </select>
            {p.rest.restMode === 'stand' && p.rest.targetType === 'distance' && (
              <div className="text-sm text-amber-300">Standing still never covers distance — use a time target.</div>
            )}
          </>
        )}
      </div>

      <div className="space-y-2 rounded-xl bg-slate-900 p-3">
        <Toggle on={p.cooldown.enabled} onChange={(v) => setStep('cooldown', { enabled: v })}>Cool-down</Toggle>
        {p.cooldown.enabled && (
          <Target type={p.cooldown.targetType} value={p.cooldown.targetValue} onChange={(t, v) => setStep('cooldown', { targetType: t, targetValue: v })} />
        )}
      </div>

      <div>
        <div className={label}>Notes</div>
        <textarea className={input} rows={2} value={p.notes ?? ''} onChange={(e) => set({ notes: e.target.value })} />
      </div>

      <div className="flex gap-2">
        <button className={`${btnGhost} flex-1`} onClick={onCancel}>Cancel</button>
        <button
          className={`${btnPrimary} flex-1`}
          disabled={!valid || (p.rest.enabled && p.rest.restMode === 'stand' && p.rest.targetType === 'distance')}
          onClick={() => onSave({ ...p, name: p.name.trim() })}
        >
          Save
        </button>
      </div>
    </div>
  );
}

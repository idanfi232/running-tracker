import { useState } from 'react';
import type { CustomStep, RestMode, StepKind, TargetType, WorkoutCategory, WorkoutPlan } from '../../types/workout';
import { flattenPlan } from '../../engine/flattenPlan';
import { stepName, useI18n } from '../../i18n';
import { CATEGORIES, STEP_STYLE, btnGhost, btnPrimary } from '../ui';

const input = 'w-full rounded-lg bg-slate-800 px-3 py-2 text-base';
const label = 'text-xs uppercase tracking-wide text-slate-400';

const KINDS: StepKind[] = ['warmup', 'steady', 'work', 'rest', 'cooldown'];

const DEFAULTS: Record<StepKind, Omit<CustomStep, 'id'>> = {
  warmup: { kind: 'warmup', targetType: 'distance', targetValue: 1000 },
  steady: { kind: 'steady', targetType: 'distance', targetValue: 1000 },
  work: { kind: 'work', targetType: 'distance', targetValue: 1000 },
  rest: { kind: 'rest', targetType: 'distance', targetValue: 100, restMode: 'easy_jog' },
  cooldown: { kind: 'cooldown', targetType: 'distance', targetValue: 1000 },
};

function Target({
  type,
  value,
  onChange,
}: {
  type: TargetType;
  value: number;
  onChange: (t: TargetType, v: number) => void;
}) {
  const { t } = useI18n();
  return (
    <div className="flex gap-2">
      <select
        className={`${input} !w-28`}
        value={type}
        onChange={(e) => onChange(e.target.value as TargetType, e.target.value === 'distance' ? 1000 : 60)}
      >
        <option value="distance">{t('f.distance')}</option>
        <option value="duration">{t('f.time')}</option>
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
        <span className="pointer-events-none absolute end-3 top-2.5 text-sm text-slate-400">
          {type === 'distance' ? t('unit.m') : t('unit.sec')}
        </span>
      </div>
    </div>
  );
}

function StepList({ steps, onChange }: { steps: CustomStep[]; onChange: (s: CustomStep[]) => void }) {
  const { t } = useI18n();
  const upd = (i: number, patch: Partial<CustomStep>) =>
    onChange(steps.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= steps.length) return;
    const c = [...steps];
    [c[i], c[j]] = [c[j], c[i]];
    onChange(c);
  };
  const totalM = steps.filter((s) => s.targetType === 'distance').reduce((a, s) => a + s.targetValue, 0);
  const icon = 'rounded-lg bg-slate-800 px-3 py-1.5 text-sm font-bold disabled:opacity-30';

  return (
    <div className="space-y-3">
      <div className="text-lg font-bold">{t('f.steps')}</div>

      {steps.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-700 p-4 text-center text-sm text-slate-400">
          {t('f.empty')}
        </div>
      )}

      {steps.map((s, i) => (
        <div
          key={s.id}
          className="space-y-2 rounded-xl bg-slate-900 p-3"
          style={{ borderInlineStart: `5px solid ${STEP_STYLE[s.kind].hex}` }}
        >
          <div className="flex items-center gap-2">
            <span className="w-6 text-center text-sm font-bold text-slate-400">{i + 1}</span>
            <select
              className={`${input} flex-1`}
              value={s.kind}
              onChange={(e) => {
                const kind = e.target.value as StepKind;
                upd(i, { kind, restMode: kind === 'rest' ? (s.restMode ?? 'easy_jog') : undefined });
              }}
            >
              {KINDS.map((k) => (
                <option key={k} value={k}>
                  {stepName(t, { kind: k })}
                </option>
              ))}
            </select>
            <button className={icon} aria-label={t('f.up')} disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
            <button className={icon} aria-label={t('f.down')} disabled={i === steps.length - 1} onClick={() => move(i, 1)}>↓</button>
            <button
              className={icon}
              aria-label={t('f.dup')}
              onClick={() => onChange([...steps.slice(0, i + 1), { ...s, id: crypto.randomUUID() }, ...steps.slice(i + 1)])}
            >
              ⧉
            </button>
            <button className={icon} aria-label={t('f.remove')} onClick={() => onChange(steps.filter((_, j) => j !== i))}>✕</button>
          </div>
          <Target
            type={s.targetType}
            value={s.targetValue}
            onChange={(type, value) => upd(i, { targetType: type, targetValue: value })}
          />
          {s.kind === 'rest' && (
            <>
              <select
                className={input}
                value={s.restMode ?? 'easy_jog'}
                onChange={(e) => upd(i, { restMode: e.target.value as RestMode })}
              >
                <option value="easy_jog">{t('rest.easy_jog')}</option>
                <option value="walk">{t('rest.walk')}</option>
                <option value="stand">{t('rest.stand')}</option>
              </select>
              {s.restMode === 'stand' && s.targetType === 'distance' && (
                <div className="text-sm text-amber-300">{t('f.standWarn')}</div>
              )}
            </>
          )}
        </div>
      ))}

      {/* Add step: pick the step type from the dropdown and it is appended. */}
      <select
        className="w-full rounded-xl bg-emerald-500 px-4 py-3 text-base font-semibold text-slate-950"
        value=""
        onChange={(e) => {
          const kind = e.target.value as StepKind;
          if (!kind) return;
          onChange([...steps, { id: crypto.randomUUID(), ...DEFAULTS[kind] }]);
        }}
      >
        <option value="" disabled>
          {t('f.addStep')}
        </option>
        {KINDS.map((k) => (
          <option key={k} value={k} className="bg-slate-800 text-slate-100">
            {stepName(t, { kind: k })}
          </option>
        ))}
      </select>

      {totalM > 0 && (
        <div className="text-sm text-slate-400">
          {t('f.total')}: <bdi dir="ltr">{(totalM / 1000).toFixed(2)} {t('unit.km')}</bdi>
        </div>
      )}
    </div>
  );
}

/** Older plans (warm-up/repeats/cool-down) become an editable step list. */
function normalize(plan: WorkoutPlan): WorkoutPlan {
  if (plan.steps !== undefined) return plan;
  return {
    ...plan,
    steps: flattenPlan(plan).map<CustomStep>((x) => ({
      id: crypto.randomUUID(),
      kind: x.kind,
      targetType: x.targetType,
      targetValue: x.targetValue,
      targetPaceRange: x.targetPaceRange,
      restMode: x.restMode,
    })),
  };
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
  const { t } = useI18n();
  const [p, setP] = useState<WorkoutPlan>(() => normalize(initial));
  const set = (patch: Partial<WorkoutPlan>) => setP((x) => ({ ...x, ...patch }));
  const steps = p.steps ?? [];

  const valid =
    p.name.trim().length > 0 &&
    steps.length > 0 &&
    steps.every(
      (x) => x.targetValue > 0 && !(x.kind === 'rest' && x.restMode === 'stand' && x.targetType === 'distance'),
    );

  return (
    <div className="space-y-4">
      <div>
        <div className={label}>{t('f.name')}</div>
        <input className={input} value={p.name} onChange={(e) => set({ name: e.target.value })} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <div className={label}>{t('f.category')}</div>
          <select className={input} value={p.category} onChange={(e) => set({ category: e.target.value as WorkoutCategory })}>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{t(`cat.${c}`)}</option>
            ))}
          </select>
        </div>
        <div>
          <div className={label}>{t('f.alertEvery')}</div>
          <input
            className={input}
            type="number"
            min={0}
            value={p.alertIntervalMeters}
            onChange={(e) => set({ alertIntervalMeters: Number(e.target.value) })}
          />
        </div>
      </div>

      <StepList steps={steps} onChange={(next) => set({ steps: next })} />

      <div>
        <div className={label}>{t('f.notes')}</div>
        <textarea className={input} rows={2} value={p.notes ?? ''} onChange={(e) => set({ notes: e.target.value })} />
      </div>

      <div className="flex gap-2">
        <button className={`${btnGhost} flex-1`} onClick={onCancel}>{t('f.cancel')}</button>
        <button className={`${btnPrimary} flex-1`} disabled={!valid} onClick={() => onSave({ ...p, name: p.name.trim() })}>
          {t('f.save')}
        </button>
      </div>
    </div>
  );
}

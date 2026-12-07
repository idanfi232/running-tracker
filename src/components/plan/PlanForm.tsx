import { useState } from 'react';
import type { CustomStep, RestMode, StepConfig, StepKind, TargetType, WorkoutCategory, WorkoutPlan } from '../../types/workout';
import { flattenPlan } from '../../engine/flattenPlan';
import { stepName, useI18n } from '../../i18n';
import { CATEGORIES, STEP_STYLE, btnGhost, btnPrimary } from '../ui';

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

function Toggle({ on, onChange, children }: { on: boolean; onChange: (v: boolean) => void; children: string }) {
  return (
    <label className="flex items-center gap-2 text-base font-semibold">
      <input type="checkbox" className="h-5 w-5 accent-emerald-500" checked={on} onChange={(e) => onChange(e.target.checked)} />
      {children}
    </label>
  );
}


const KINDS: StepKind[] = ['warmup', 'steady', 'work', 'rest', 'cooldown'];

function CustomSteps({ steps, onChange }: { steps: CustomStep[]; onChange: (s: CustomStep[]) => void }) {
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
      <div className="text-sm text-slate-400">{t('f.customHint')}</div>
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
              onChange={(e) => upd(i, { kind: e.target.value as StepKind })}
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
            <button className={icon} aria-label={t('f.remove')} disabled={steps.length === 1} onClick={() => onChange(steps.filter((_, j) => j !== i))}>✕</button>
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
      <button
        className={`${btnGhost} w-full`}
        onClick={() =>
          onChange([...steps, { id: crypto.randomUUID(), kind: 'steady', targetType: 'distance', targetValue: 1000 }])
        }
      >
        {t('f.addStep')}
      </button>
      {totalM > 0 && (
        <div className="text-sm text-slate-400">
          {t('f.total')}: <bdi dir="ltr">{(totalM / 1000).toFixed(2)} {t('unit.km')}</bdi>
        </div>
      )}
    </div>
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
  const { t } = useI18n();
  const [p, setP] = useState<WorkoutPlan>(initial);
  const set = (patch: Partial<WorkoutPlan>) => setP((x) => ({ ...x, ...patch }));
  const setStep = (key: 'warmup' | 'rest' | 'cooldown', patch: Partial<StepConfig>) =>
    setP((x) => ({ ...x, [key]: { ...x[key], ...patch } }));

  const custom = p.steps !== undefined;
  const structuredValid =
    p.repetitions >= 1 &&
    p.work.targetValue > 0 &&
    (!p.warmup.enabled || p.warmup.targetValue > 0) &&
    (!p.rest.enabled || p.rest.targetValue > 0) &&
    (!p.cooldown.enabled || p.cooldown.targetValue > 0) &&
    !(p.rest.enabled && p.rest.restMode === 'stand' && p.rest.targetType === 'distance');
  const customValid =
    (p.steps?.length ?? 0) > 0 &&
    (p.steps ?? []).every(
      (x) => x.targetValue > 0 && !(x.kind === 'rest' && x.restMode === 'stand' && x.targetType === 'distance'),
    );
  const valid = p.name.trim().length > 0 && (custom ? customValid : structuredValid);

  const toCustom = () =>
    set({
      steps: flattenPlan({ ...p, steps: undefined }).map<CustomStep>((x) => ({
        id: crypto.randomUUID(),
        kind: x.kind,
        targetType: x.targetType,
        targetValue: x.targetValue,
        targetPaceRange: x.targetPaceRange,
        restMode: x.restMode,
      })),
    });
  const modeBtn = (active: boolean) =>
    `flex-1 rounded-lg py-2 text-sm font-bold ${active ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800'}`;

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

      <div className="flex gap-2 rounded-xl bg-slate-900 p-1">
        <button className={modeBtn(!custom)} onClick={() => set({ steps: undefined })}>{t('f.modeSimple')}</button>
        <button className={modeBtn(custom)} onClick={() => !custom && toCustom()}>{t('f.modeCustom')}</button>
      </div>

      {custom ? (
        <CustomSteps steps={p.steps ?? []} onChange={(steps) => set({ steps })} />
      ) : (
        <>
      <div className="space-y-2 rounded-xl bg-slate-900 p-3">
        <Toggle on={p.warmup.enabled} onChange={(v) => setStep('warmup', { enabled: v })}>{t('f.warmup')}</Toggle>
        {p.warmup.enabled && (
          <Target type={p.warmup.targetType} value={p.warmup.targetValue} onChange={(t, v) => setStep('warmup', { targetType: t, targetValue: v })} />
        )}
      </div>

      <div className="space-y-2 rounded-xl bg-slate-900 p-3">
        <div className="font-semibold">{t('f.repeat')}</div>
        <div>
          <div className={label}>{t('f.reps')}</div>
          <input
            className={input}
            type="number"
            min={1}
            value={p.repetitions}
            onChange={(e) => set({ repetitions: Math.max(1, Math.floor(Number(e.target.value))) })}
          />
        </div>
        <div className={label}>{t('f.work')}</div>
        <Target type={p.work.targetType} value={p.work.targetValue} onChange={(t, v) => set({ work: { ...p.work, targetType: t, targetValue: v } })} />
        <Toggle on={p.rest.enabled} onChange={(v) => setStep('rest', { enabled: v })}>{t('f.restBetween')}</Toggle>
        {p.rest.enabled && (
          <>
            <Target type={p.rest.targetType} value={p.rest.targetValue} onChange={(t, v) => setStep('rest', { targetType: t, targetValue: v })} />
            <select className={input} value={p.rest.restMode ?? 'easy_jog'} onChange={(e) => setStep('rest', { restMode: e.target.value as RestMode })}>
              <option value="easy_jog">{t('rest.easy_jog')}</option>
              <option value="walk">{t('rest.walk')}</option>
              <option value="stand">{t('rest.stand')}</option>
            </select>
            {p.rest.restMode === 'stand' && p.rest.targetType === 'distance' && (
              <div className="text-sm text-amber-300">{t('f.standWarn')}</div>
            )}
          </>
        )}
      </div>

      <div className="space-y-2 rounded-xl bg-slate-900 p-3">
        <Toggle on={p.cooldown.enabled} onChange={(v) => setStep('cooldown', { enabled: v })}>{t('f.cooldown')}</Toggle>
        {p.cooldown.enabled && (
          <Target type={p.cooldown.targetType} value={p.cooldown.targetValue} onChange={(t, v) => setStep('cooldown', { targetType: t, targetValue: v })} />
        )}
      </div>

        </>
      )}

      <div>
        <div className={label}>{t('f.notes')}</div>
        <textarea className={input} rows={2} value={p.notes ?? ''} onChange={(e) => set({ notes: e.target.value })} />
      </div>

      <div className="flex gap-2">
        <button className={`${btnGhost} flex-1`} onClick={onCancel}>{t('f.cancel')}</button>
        <button
          className={`${btnPrimary} flex-1`}
          disabled={!valid}
          onClick={() => onSave({ ...p, name: p.name.trim() })}
        >
          {t('f.save')}
        </button>
      </div>
    </div>
  );
}

import { useState } from 'react';
import type {
  CustomStep,
  PlanItem,
  RepeatBlock,
  RestMode,
  StepKind,
  TargetType,
  WorkoutCategory,
  WorkoutPlan,
} from '../../types/workout';
import { flattenPlan } from '../../engine/flattenPlan';
import { stepName, useI18n } from '../../i18n';
import { CATEGORIES, STEP_STYLE, btnGhost, btnPrimary } from '../ui';

const input = 'w-full rounded-lg bg-slate-800 px-3 py-2 text-base';
const label = 'text-xs uppercase tracking-wide text-slate-400';
const iconBtn = 'rounded-lg bg-slate-800 px-3 py-1.5 text-sm font-bold disabled:opacity-30';

const KINDS: StepKind[] = ['warmup', 'steady', 'work', 'rest', 'cooldown'];

const DEFAULTS: Record<StepKind, Omit<CustomStep, 'id'>> = {
  warmup: { kind: 'warmup', targetType: 'distance', targetValue: 0 },
  steady: { kind: 'steady', targetType: 'distance', targetValue: 0 },
  work: { kind: 'work', targetType: 'distance', targetValue: 0 },
  rest: { kind: 'rest', targetType: 'distance', targetValue: 0, restMode: 'easy_jog' },
  cooldown: { kind: 'cooldown', targetType: 'distance', targetValue: 0 },
};

const leaf = (kind: StepKind): CustomStep => ({ id: crypto.randomUUID(), ...DEFAULTS[kind] });

/** New repeat block opens with a fast step and a rest step already inside. */
const newRepeat = (): RepeatBlock => ({
  id: crypto.randomUUID(),
  kind: 'repeat',
  repetitions: 5,
  skipLastRest: true,
  steps: [leaf('work'), leaf('rest')],
});

const cloneItem = (it: PlanItem): PlanItem =>
  it.kind === 'repeat'
    ? { ...it, id: crypto.randomUUID(), steps: it.steps.map((s) => ({ ...s, id: crypto.randomUUID() })) }
    : { ...it, id: crypto.randomUUID() };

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
        onChange={(e) => onChange(e.target.value as TargetType, 0)}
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
          value={value > 0 ? value : ''}
          onChange={(e) => onChange(type, e.target.value === '' ? 0 : Number(e.target.value))}
        />
        <span className="pointer-events-none absolute end-3 top-2.5 text-sm text-slate-400">
          {type === 'distance' ? t('unit.m') : t('unit.sec')}
        </span>
      </div>
    </div>
  );
}

function RowActions({
  i,
  len,
  onMove,
  onDup,
  onRemove,
}: {
  i: number;
  len: number;
  onMove: (d: number) => void;
  onDup: () => void;
  onRemove: () => void;
}) {
  const { t } = useI18n();
  return (
    <>
      <button className={iconBtn} aria-label={t('f.up')} disabled={i === 0} onClick={() => onMove(-1)}>↑</button>
      <button className={iconBtn} aria-label={t('f.down')} disabled={i === len - 1} onClick={() => onMove(1)}>↓</button>
      <button className={iconBtn} aria-label={t('f.dup')} onClick={onDup}>⧉</button>
      <button className={iconBtn} aria-label={t('f.remove')} onClick={onRemove}>✕</button>
    </>
  );
}

function LeafRow({
  step,
  index,
  len,
  onChange,
  onMove,
  onDup,
  onRemove,
}: {
  step: CustomStep;
  index: number;
  len: number;
  onChange: (patch: Partial<CustomStep>) => void;
  onMove: (d: number) => void;
  onDup: () => void;
  onRemove: () => void;
}) {
  const { t } = useI18n();
  return (
    <div
      className="space-y-2 rounded-xl bg-slate-900 p-3"
      style={{ borderInlineStart: `5px solid ${STEP_STYLE[step.kind].hex}` }}
    >
      <div className="flex items-center gap-2">
        <span className="w-6 text-center text-sm font-bold text-slate-400">{index + 1}</span>
        <select
          className={`${input} min-w-0 flex-1`}
          value={step.kind}
          onChange={(e) => {
            const kind = e.target.value as StepKind;
            onChange({ kind, restMode: kind === 'rest' ? (step.restMode ?? 'easy_jog') : undefined });
          }}
        >
          {KINDS.map((k) => (
            <option key={k} value={k}>
              {stepName(t, { kind: k })}
            </option>
          ))}
        </select>
        <RowActions i={index} len={len} onMove={onMove} onDup={onDup} onRemove={onRemove} />
      </div>
      <Target
        type={step.targetType}
        value={step.targetValue}
        onChange={(type, value) => onChange({ targetType: type, targetValue: value })}
      />
      {step.kind === 'rest' && (
        <>
          <select
            className={input}
            value={step.restMode ?? 'easy_jog'}
            onChange={(e) => onChange({ restMode: e.target.value as RestMode })}
          >
            <option value="easy_jog">{t('rest.easy_jog')}</option>
            <option value="walk">{t('rest.walk')}</option>
            <option value="stand">{t('rest.stand')}</option>
          </select>
          {step.restMode === 'stand' && step.targetType === 'distance' && (
            <div className="text-sm text-amber-300">{t('f.standWarn')}</div>
          )}
        </>
      )}
    </div>
  );
}

/** Ordered list of steps (and, at top level, repeat blocks) with an "add" dropdown. */
function ItemList({
  items,
  onChange,
  allowRepeat,
  addLabel,
}: {
  items: PlanItem[];
  onChange: (items: PlanItem[]) => void;
  allowRepeat: boolean;
  addLabel: string;
}) {
  const { t } = useI18n();
  const patch = (i: number, p: Partial<CustomStep> | Partial<RepeatBlock>) =>
    onChange(items.map((it, j) => (j === i ? ({ ...it, ...p } as PlanItem) : it)));
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= items.length) return;
    const c = [...items];
    [c[i], c[j]] = [c[j], c[i]];
    onChange(c);
  };
  const dup = (i: number) => onChange([...items.slice(0, i + 1), cloneItem(items[i]), ...items.slice(i + 1)]);
  const remove = (i: number) => onChange(items.filter((_, j) => j !== i));

  return (
    <div className="space-y-3">
      {items.map((it, i) =>
        it.kind === 'repeat' ? (
          <div key={it.id} className="space-y-3 rounded-xl border-2 border-sky-500/50 bg-slate-900/40 p-3">
            <div className="flex items-center gap-2">
              <span className="w-6 text-center text-sm font-bold text-slate-400">{i + 1}</span>
              <span className="font-bold text-sky-300">{t('f.repeatBlock')}</span>
              <span className="flex-1" />
              <RowActions i={i} len={items.length} onMove={(d) => move(i, d)} onDup={() => dup(i)} onRemove={() => remove(i)} />
            </div>
            <div>
              <div className={label}>{t('f.repsCount')}</div>
              <input
                className={input}
                type="number"
                min={1}
                inputMode="numeric"
                value={it.repetitions}
                onChange={(e) => patch(i, { repetitions: Math.floor(Number(e.target.value)) })}
              />
            </div>
            <div className="space-y-3 border-sky-500/30 ps-3" style={{ borderInlineStart: '2px solid' }}>
              <ItemList
                items={it.steps}
                onChange={(steps) => patch(i, { steps: steps as CustomStep[] })}
                allowRepeat={false}
                addLabel={t('f.addInBlock')}
              />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="h-5 w-5 accent-sky-400"
                checked={it.skipLastRest}
                onChange={(e) => patch(i, { skipLastRest: e.target.checked })}
              />
              {t('f.skipLastRest')}
            </label>
          </div>
        ) : (
          <LeafRow
            key={it.id}
            step={it}
            index={i}
            len={items.length}
            onChange={(p) => patch(i, p)}
            onMove={(d) => move(i, d)}
            onDup={() => dup(i)}
            onRemove={() => remove(i)}
          />
        ),
      )}

      <select
        className="w-full rounded-xl bg-emerald-500 px-4 py-3 text-base font-semibold text-slate-950"
        value=""
        onChange={(e) => {
          const v = e.target.value;
          if (!v) return;
          onChange([...items, v === 'repeat' ? newRepeat() : leaf(v as StepKind)]);
        }}
      >
        <option value="" disabled>
          {addLabel}
        </option>
        {allowRepeat && (
          <option value="repeat" className="bg-slate-800 text-slate-100">
            {t('f.repeatBlock')}
          </option>
        )}
        {KINDS.map((k) => (
          <option key={k} value={k} className="bg-slate-800 text-slate-100">
            {stepName(t, { kind: k })}
          </option>
        ))}
      </select>
    </div>
  );
}

/** Older plans (warm-up / repeats / cool-down fields) become an editable item list. */
function normalize(plan: WorkoutPlan): WorkoutPlan {
  if (plan.steps !== undefined) return plan;
  const items: PlanItem[] = [];
  const mk = (kind: StepKind, c: { targetType: TargetType; targetValue: number; restMode?: RestMode }): CustomStep => ({
    id: crypto.randomUUID(),
    kind,
    targetType: c.targetType,
    targetValue: c.targetValue,
    restMode: kind === 'rest' ? (c.restMode ?? 'easy_jog') : undefined,
  });
  if (plan.warmup.enabled) items.push(mk('warmup', plan.warmup));
  const work = mk('work', plan.work);
  if (plan.repetitions > 1) {
    items.push({
      id: crypto.randomUUID(),
      kind: 'repeat',
      repetitions: plan.repetitions,
      skipLastRest: true,
      steps: plan.rest.enabled ? [work, mk('rest', plan.rest)] : [work],
    });
  } else {
    items.push(work);
  }
  if (plan.cooldown.enabled) items.push(mk('cooldown', plan.cooldown));
  return { ...plan, steps: items };
}

const leafValid = (x: CustomStep) =>
  x.targetValue > 0 && !(x.kind === 'rest' && x.restMode === 'stand' && x.targetType === 'distance');

export default function PlanForm({
  initial,
  onSave,
  onCancel,
  onDelete,
}: {
  initial: WorkoutPlan;
  onSave: (p: WorkoutPlan) => void;
  onCancel: () => void;
  onDelete?: () => void;
}) {
  const { t } = useI18n();
  const [p, setP] = useState<WorkoutPlan>(() => normalize(initial));
  const set = (patch: Partial<WorkoutPlan>) => setP((x) => ({ ...x, ...patch }));
  const items = p.steps ?? [];

  const valid =
    p.name.trim().length > 0 &&
    items.length > 0 &&
    items.every((it) =>
      it.kind === 'repeat'
        ? it.repetitions >= 1 && it.steps.length > 0 && it.steps.every(leafValid)
        : leafValid(it),
    );

  const totalM = flattenPlan(p)
    .filter((s) => s.targetType === 'distance')
    .reduce((a, s) => a + s.targetValue, 0);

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

      <div className="text-lg font-bold">{t('f.steps')}</div>
      {items.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-700 p-4 text-center text-sm text-slate-400">
          {t('f.empty')}
        </div>
      )}
      <ItemList items={items} onChange={(next) => set({ steps: next })} allowRepeat addLabel={t('f.addStep')} />
      {totalM > 0 && (
        <div className="text-sm text-slate-400">
          {t('f.total')}: <bdi dir="ltr">{(totalM / 1000).toFixed(2)} {t('unit.km')}</bdi>
        </div>
      )}

      <div>
        <div className={label}>{t('f.notes')}</div>
        <textarea className={input} rows={2} value={p.notes ?? ''} onChange={(e) => set({ notes: e.target.value })} />
      </div>

      {onDelete && (
        <button className="w-full rounded-xl border border-rose-500/40 px-4 py-3 font-semibold text-rose-300" onClick={onDelete}>
          {t('p.deleteBtn')}
        </button>
      )}

      {/* Always-visible action bar (covers the bottom nav while editing). */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-800 bg-slate-950/95 backdrop-blur">
        <div className="mx-auto flex max-w-md gap-2 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
          <button className={`${btnGhost} flex-1`} onClick={onCancel}>{t('f.cancel')}</button>
          <button className={`${btnPrimary} flex-1`} disabled={!valid} onClick={() => onSave({ ...p, name: p.name.trim() })}>
            {t('f.save')}
          </button>
        </div>
      </div>
    </div>
  );
}

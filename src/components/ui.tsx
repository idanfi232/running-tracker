import type { ReactNode } from 'react';
import { useI18n } from '../i18n';
import type { StepKind, WorkoutCategory } from '../types/workout';

export const CATEGORIES: WorkoutCategory[] = ['volume', 'tempo', 'intervals', 'recovery', 'race'];

const CAT_STYLE: Record<WorkoutCategory, string> = {
  volume: 'bg-sky-500/20 text-sky-300',
  tempo: 'bg-amber-500/20 text-amber-300',
  intervals: 'bg-rose-500/20 text-rose-300',
  recovery: 'bg-emerald-500/20 text-emerald-300',
  race: 'bg-violet-500/20 text-violet-300',
};

/** Keeps numbers, signs and times left-to-right inside RTL text. */
export function Ltr({ children }: { children: ReactNode }) {
  return <bdi dir="ltr">{children}</bdi>;
}

export function CategoryBadge({ category }: { category: WorkoutCategory }) {
  const { t } = useI18n();
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold uppercase ${CAT_STYLE[category]}`}>
      {t(`cat.${category}`)}
    </span>
  );
}

export const STEP_STYLE: Record<StepKind, { text: string; bg: string; bar: string; hex: string }> = {
  steady: { text: 'text-emerald-300', bg: 'bg-emerald-500/15', bar: 'bg-emerald-400', hex: '#34d399' },
  warmup: { text: 'text-amber-300', bg: 'bg-amber-500/15', bar: 'bg-amber-400', hex: '#fbbf24' },
  work: { text: 'text-rose-300', bg: 'bg-rose-500/15', bar: 'bg-rose-500', hex: '#f43f5e' },
  rest: { text: 'text-sky-300', bg: 'bg-sky-500/15', bar: 'bg-sky-400', hex: '#38bdf8' },
  cooldown: { text: 'text-violet-300', bg: 'bg-violet-500/15', bar: 'bg-violet-400', hex: '#a78bfa' },
};

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl bg-slate-900 p-4 ${className}`}>{children}</div>;
}

export function Stat({ label, value, unit, big = false }: { label: string; value: string; unit?: string; big?: boolean }) {
  return (
    <div>
      <div className="text-xs uppercase tracking-wide text-slate-400">{label}</div>
      <div className={`font-bold tabular-nums leading-tight ${big ? 'text-5xl' : 'text-xl'}`}>
        <Ltr>{value}</Ltr>
        {unit && <span className="ms-1 text-sm font-medium text-slate-400">{unit}</span>}
      </div>
    </div>
  );
}

export const btn =
  'rounded-xl px-4 py-3 text-base font-semibold active:scale-95 transition disabled:opacity-40';
export const btnPrimary = `${btn} bg-emerald-500 text-slate-950`;
export const btnGhost = `${btn} bg-slate-800 text-slate-100`;
export const btnDanger = `${btn} bg-rose-600 text-white`;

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

/** A stat in its own tile ("cube") with a clear, larger label. */
export function Stat({
  label,
  value,
  unit,
  big = false,
  compact = false,
}: {
  label: string;
  value: string;
  unit?: string;
  big?: boolean;
  compact?: boolean;
}) {
  return (
    <div className={`rounded-xl bg-slate-800/70 ring-1 ring-slate-700/60 ${compact ? 'px-2.5 py-1.5' : 'p-3'}`}>
      <div className={`font-semibold text-slate-300 ${compact ? 'text-xs' : 'mb-1 text-sm'}`}>{label}</div>
      <div className={`font-bold tabular-nums leading-tight ${compact ? (big ? 'text-3xl' : 'text-lg') : big ? 'text-4xl' : 'text-xl'}`}>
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

export function PlayIcon({ className = 'h-7 w-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M8 5.14v13.72a1 1 0 0 0 1.52.85l11.1-6.86a1 1 0 0 0 0-1.7L9.52 4.29A1 1 0 0 0 8 5.14z" />
    </svg>
  );
}

export function CopyIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M5 15V6a2 2 0 0 1 2-2h9" />
    </svg>
  );
}

export function ConfirmDialog({
  title,
  message,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
  tone = 'danger',
}: {
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  tone?: 'danger' | 'info';
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-6" onClick={onCancel}>
      <div
        role="alertdialog"
        aria-modal="true"
        className="w-full max-w-sm rounded-2xl bg-slate-900 p-5 shadow-2xl ring-1 ring-slate-700"
        onClick={(e) => e.stopPropagation()}
      >
        <div className={`mb-3 flex h-12 w-12 items-center justify-center rounded-full text-2xl ${tone === 'danger' ? 'bg-rose-500/15' : 'bg-emerald-500/15'}`}>{tone === 'danger' ? '🗑️' : '☁️'}</div>
        <h2 className="text-xl font-bold">{title}</h2>
        <p className="mt-2 text-slate-300">{message}</p>
        <div className="mt-5 flex gap-2">
          <button className={`${btnGhost} flex-1`} onClick={onCancel}>{cancelLabel}</button>
          <button className={`${tone === 'danger' ? btnDanger : btnPrimary} flex-1`} onClick={onConfirm}>{confirmLabel}</button>
        </div>
      </div>
    </div>
  );
}

export function Toast({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex justify-center px-4">
      <div role="status" className="rounded-full bg-slate-100 px-5 py-2.5 text-sm font-semibold text-slate-900 shadow-lg">
        ✓ {message}
      </div>
    </div>
  );
}

/** Shown after Finish (or when a workout completes): save or discard, then leave the run screen. */
export function FinishDialog({
  title,
  message,
  saveLabel,
  discardLabel,
  continueLabel,
  onSave,
  onDiscard,
  onContinue,
}: {
  title: string;
  message: string;
  saveLabel: string;
  discardLabel: string;
  continueLabel?: string;
  onSave: () => void;
  onDiscard: () => void;
  onContinue?: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-6">
      <div role="alertdialog" aria-modal="true" className="w-full max-w-sm rounded-2xl bg-slate-900 p-5 shadow-2xl ring-1 ring-slate-700">
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/15 text-2xl">🏁</div>
        <h2 className="text-xl font-bold">{title}</h2>
        <p className="mt-2 text-slate-300">{message}</p>
        <div className="mt-5 flex gap-2">
          <button className={`${btnDanger} flex-1`} onClick={onDiscard}>{discardLabel}</button>
          <button className={`${btnPrimary} flex-1`} onClick={onSave}>{saveLabel}</button>
        </div>
        {onContinue && continueLabel && (
          <button className="mt-3 w-full text-center text-sm text-slate-400 underline" onClick={onContinue}>
            {continueLabel}
          </button>
        )}
      </div>
    </div>
  );
}

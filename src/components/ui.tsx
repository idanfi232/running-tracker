import type { ReactNode } from 'react';
import { useI18n } from '../i18n';
import type { StepKind, WorkoutCategory } from '../types/workout';

export const CATEGORIES: WorkoutCategory[] = ['volume', 'tempo', 'intervals', 'recovery', 'race'];

const CAT_STYLE: Record<WorkoutCategory, string> = {
  volume: 'bg-rest/20 text-rest',
  tempo: 'bg-warmup/20 text-warmup',
  intervals: 'bg-fast/20 text-fast',
  recovery: 'bg-steady/20 text-steady',
  race: 'bg-cooldown/20 text-cooldown',
};

/** Keeps numbers, signs and times left-to-right inside RTL text. */
export function Ltr({ children }: { children: ReactNode }) {
  return <bdi dir="ltr">{children}</bdi>;
}

export function CategoryBadge({ category }: { category: WorkoutCategory }) {
  const { t } = useI18n();
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${CAT_STYLE[category]}`}>
      {t(`cat.${category}`)}
    </span>
  );
}

export const STEP_STYLE: Record<StepKind, { text: string; bg: string; bar: string; hex: string }> = {
  steady: { text: 'text-steady', bg: 'bg-steady/15', bar: 'bg-steady', hex: '#3CCDB7' },
  warmup: { text: 'text-warmup', bg: 'bg-warmup/15', bar: 'bg-warmup', hex: '#F3C14E' },
  work: { text: 'text-fast', bg: 'bg-fast/15', bar: 'bg-fast', hex: '#FF6155' },
  rest: { text: 'text-rest', bg: 'bg-rest/15', bar: 'bg-rest', hex: '#5FA8FF' },
  cooldown: { text: 'text-cooldown', bg: 'bg-cooldown/15', bar: 'bg-cooldown', hex: '#A78BFA' },
};

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl bg-panel p-4 ${className}`}>{children}</div>;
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
    <div className={`rounded-xl bg-raised/70 ring-1 ring-line/60 ${compact ? 'px-2.5 py-1.5' : 'p-3'}`}>
      <div className={`font-semibold text-haze ${compact ? 'text-xs' : 'mb-1 text-sm'}`}>{label}</div>
      <div className={`font-num font-semibold tabular-nums leading-none ${compact ? (big ? 'text-3xl' : 'text-lg') : big ? 'text-4xl' : 'text-xl'}`}>
        <Ltr>{value}</Ltr>
        {unit && <span className="ms-1 text-sm font-medium text-haze">{unit}</span>}
      </div>
    </div>
  );
}

export const btn =
  'rounded-xl px-4 py-3 text-base font-semibold active:scale-95 transition disabled:opacity-40';
export const btnPrimary = `${btn} bg-chalk text-ink`;
export const btnGhost = `${btn} bg-raised text-chalk`;
export const btnDanger = `${btn} bg-danger text-chalk`;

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
        className="w-full max-w-sm rounded-2xl bg-panel p-5 shadow-2xl ring-1 ring-line"
        onClick={(e) => e.stopPropagation()}
      >
        <div className={`mb-3 flex h-12 w-12 items-center justify-center rounded-full text-2xl ${tone === 'danger' ? 'bg-fast/15' : 'bg-steady/15'}`}>{tone === 'danger' ? '🗑️' : '☁️'}</div>
        <h2 className="text-xl font-bold">{title}</h2>
        <p className="mt-2 text-haze">{message}</p>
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
      <div role="status" className="rounded-full bg-chalk px-5 py-2.5 text-sm font-semibold text-ink shadow-lg">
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
      <div role="alertdialog" aria-modal="true" className="w-full max-w-sm rounded-2xl bg-panel p-5 shadow-2xl ring-1 ring-line">
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-steady/15 text-2xl">🏁</div>
        <h2 className="text-xl font-bold">{title}</h2>
        <p className="mt-2 text-haze">{message}</p>
        <div className="mt-5 flex gap-2">
          <button className={`${btnDanger} flex-1`} onClick={onDiscard}>{discardLabel}</button>
          <button className={`${btnPrimary} flex-1`} onClick={onSave}>{saveLabel}</button>
        </div>
        {onContinue && continueLabel && (
          <button className="mt-3 w-full text-center text-sm text-haze underline" onClick={onContinue}>
            {continueLabel}
          </button>
        )}
      </div>
    </div>
  );
}

import { useCallback, useEffect, useState } from 'react';
import { ActiveStepCard, GpsBadge, MetricsGrid } from '../components/run/LiveHud';
import { CategoryBadge, btnDanger, btnGhost, btnPrimary } from '../components/ui';
import { displayPlanName, useI18n } from '../i18n';
import { audio, type AudioMode } from '../engine/audioAlerts';
import { useRunSession, type RunMode } from '../hooks/useRunSession';
import { useWakeLock } from '../hooks/useWakeLock';
import type { RunRecord, WorkoutPlan } from '../types/workout';

const NEXT_MODE: Record<AudioMode, AudioMode> = { voice: 'chime', chime: 'silent', silent: 'voice' };

interface Props {
  plan: WorkoutPlan | null;
  mode: RunMode;
  simSpeed: number;
  onFinished: (record: RunRecord) => void;
  onAbort: () => void;
}

function RunScreen({ plan, mode, simSpeed: initialSpeed, onFinished, onAbort }: Props) {
  const { t } = useI18n();
  const [simSpeed, setSimSpeed] = useState(initialSpeed);
  const [audioMode, setAudioMode] = useState<AudioMode>(audio.mode);
  const [confirmFinish, setConfirmFinish] = useState(false);
  const session = useRunSession({ plan, mode, simSpeed, onFinished });
  const { snap } = session;
  useWakeLock(snap.state === 'running' || snap.state === 'paused');

  const paused = snap.state === 'paused';
  const gpsAcc = mode === 'sim' ? 5 : snap.lastAccuracyMeters;
  const category = plan?.category ?? 'volume';

  const finishTap = () => {
    if (!confirmFinish) {
      setConfirmFinish(true);
      window.setTimeout(() => setConfirmFinish(false), 3500);
      return;
    }
    session.finish();
  };

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col gap-3 p-3 pb-6">
      <header className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-lg font-bold">{plan ? displayPlanName(t, plan.id, plan.name) : t('freeRun')}</div>
          <div className="flex items-center gap-2">
            <CategoryBadge category={category} />
            <GpsBadge accuracy={gpsAcc} />
            {mode === 'sim' && <span className="text-xs font-bold text-amber-300">{t('sim')}</span>}
          </div>
        </div>
        <button
          className="rounded-lg bg-slate-800 px-3 py-2 text-sm font-semibold"
          onClick={() => {
            const m = NEXT_MODE[audioMode];
            audio.setMode(m);
            setAudioMode(m);
          }}
        >
          {t(`audio.${audioMode}`)}
        </button>
      </header>

      {session.gpsError && (
        <div className="rounded-xl bg-rose-500/20 p-3 text-sm text-rose-200">GPS: {session.gpsError}</div>
      )}

      <ActiveStepCard snap={snap} />
      <MetricsGrid snap={snap} />

      {session.lastAnnouncement && (
        <div className="rounded-xl bg-slate-900 px-3 py-2 text-sm text-slate-300">💬 {session.lastAnnouncement}</div>
      )}

      {mode === 'sim' && (
        <div className="flex items-center gap-2 rounded-xl bg-slate-900 p-2 text-sm">
          <span className="px-2 text-slate-400">{t('simSpeed')}</span>
          {[1, 5, 20].map((s) => (
            <button
              key={s}
              onClick={() => setSimSpeed(s)}
              className={`flex-1 rounded-lg py-2 font-bold ${simSpeed === s ? 'bg-amber-400 text-slate-950' : 'bg-slate-800'}`}
            >
              {s}x
            </button>
          ))}
        </div>
      )}

      <div className="mt-auto grid grid-cols-3 gap-2">
        <button className={paused ? btnPrimary : btnGhost} onClick={paused ? session.resume : session.pause}>
          {paused ? t('resume') : t('pause')}
        </button>
        <button className={btnGhost} onClick={session.skip} disabled={!snap.step || paused}>
          {t('nextStep')}
        </button>
        <button className={confirmFinish ? btnDanger : btnGhost} onClick={finishTap}>
          {confirmFinish ? t('tapAgain') : t('finish')}
        </button>
      </div>
      <button className="text-center text-sm text-slate-500 underline" onClick={onAbort}>
        {t('discard')}
      </button>
    </div>
  );
}

/** 3-2-1 before the engine (and its timer) starts. */
function Countdown({ onDone, onAbort }: { onDone: () => void; onAbort: () => void }) {
  const { t } = useI18n();
  const [n, setN] = useState(3);
  useEffect(() => {
    if (n === 0) {
      audio.beep(1100, 0.35);
      onDone();
      return;
    }
    audio.beep(700);
    const id = window.setTimeout(() => setN(n - 1), 1000);
    return () => window.clearTimeout(id);
  }, [n, onDone]);
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 p-6 text-center">
      <div className="text-xl font-semibold text-slate-300">{t('cd.ready')}</div>
      <div key={n} className="animate-pulse text-[9rem] font-black leading-none tabular-nums text-emerald-400">
        {n || ''}
      </div>
      <button className={btnGhost} onClick={onAbort}>{t('f.cancel')}</button>
    </div>
  );
}

export default function ActiveRunPage(props: Props) {
  const [started, setStarted] = useState(false);
  const begin = useCallback(() => setStarted(true), []);
  return started ? (
    <RunScreen {...props} />
  ) : (
    <Countdown onDone={begin} onAbort={props.onAbort} />
  );
}

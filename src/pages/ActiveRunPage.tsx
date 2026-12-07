import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { ActiveStepCard, GpsBadge, MetricsGrid } from '../components/run/LiveHud';
import { CategoryBadge, FinishDialog, btnGhost } from '../components/ui';
import { displayPlanName, useI18n } from '../i18n';
import { audio, type AudioMode } from '../engine/audioAlerts';
import { useRunSession, type RunMode } from '../hooks/useRunSession';
import { useWakeLock } from '../hooks/useWakeLock';
import { LIVE_MAP_DEFAULT, LIVE_MAP_KEY, MAP_MODE_KEY, useSetting, type MapMode, type Toggle } from '../settings';
import type { RunRecord, WorkoutPlan } from '../types/workout';

const LiveMap = lazy(() => import('../components/map/LiveMap'));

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
  const [finishAsk, setFinishAsk] = useState(false); // user pressed Finish
  const [pending, setPending] = useState<RunRecord | null>(null); // workout completed by itself
  const saveIntent = useRef(false);
  const pausedBefore = useRef(false);
  const session = useRunSession({
    plan,
    mode,
    simSpeed,
    // Called once when the run completes. If the user already chose Save, save; else ask.
    onFinished: (record) => {
      const r = mode === 'sim' ? { ...record, simulated: true } : record;
      if (saveIntent.current) onFinished(r);
      else setPending(r);
    },
  });
  const { snap } = session;
  const [mapMode] = useSetting<MapMode>(MAP_MODE_KEY, 'real');
  const [liveMap, setLiveMap] = useSetting<Toggle>(LIVE_MAP_KEY, LIVE_MAP_DEFAULT);
  const showLiveMap = mapMode === 'real' && liveMap === 'on';
  useWakeLock(snap.state === 'running' || snap.state === 'paused');

  const paused = snap.state === 'paused';
  const gpsAcc = mode === 'sim' ? 5 : snap.lastAccuracyMeters;
  const category = plan?.category ?? 'volume';

  // Finish: freeze the clock and ask. Time does not run while the popup is open.
  const finishTap = () => {
    pausedBefore.current = snap.state === 'paused';
    if (snap.state === 'running') session.pause();
    setFinishAsk(true);
  };

  const saveRun = () => {
    if (pending) return onFinished(pending);
    saveIntent.current = true;
    session.finish(); // completes the run -> onFinished above -> save and leave
  };

  const keepRunning = () => {
    setFinishAsk(false);
    if (!pausedBefore.current) session.resume();
  };

  const compact = showLiveMap;
  const small = 'rounded-lg px-2.5 py-1 text-xs font-semibold';
  const bar = 'rounded-lg py-2 text-sm font-semibold active:scale-95 transition disabled:opacity-40';

  return (
    <div className="mx-auto flex h-[100dvh] max-w-md flex-col">
      {/* Scrollable content: step + numbers first, then the map fills the rest */}
      <div className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto p-2">
        <header className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="truncate text-base font-bold">{plan ? displayPlanName(t, plan.id, plan.name) : t('freeRun')}</div>
            <div className="flex items-center gap-2">
              <CategoryBadge category={category} />
              <GpsBadge accuracy={gpsAcc} />
              {mode === 'sim' && <span className="text-xs font-bold text-amber-300">{t('sim')}</span>}
            </div>
          </div>
          {mapMode === 'real' && (
            <button
              className={`${small} ${showLiveMap ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800'}`}
              aria-label={t('map.title')}
              aria-pressed={showLiveMap}
              onClick={() => setLiveMap(showLiveMap ? 'off' : 'on')}
            >
              🗺
            </button>
          )}
          <button
            className={`${small} bg-slate-800`}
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
          <div className="rounded-lg bg-rose-500/20 px-3 py-1.5 text-xs text-rose-200">GPS: {session.gpsError}</div>
        )}

        <ActiveStepCard snap={snap} compact={compact} />
        <MetricsGrid snap={snap} compact={compact} />

        {session.lastAnnouncement && (
          <div className="truncate rounded-lg bg-slate-900 px-3 py-1 text-xs text-slate-300">💬 {session.lastAnnouncement}</div>
        )}

        {mode === 'sim' && (
          <div className="flex items-center gap-2 rounded-lg bg-slate-900 p-1.5 text-xs">
            <span className="px-1 text-slate-400">{t('simSpeed')}</span>
            {[1, 5, 20].map((s) => (
              <button
                key={s}
                onClick={() => setSimSpeed(s)}
                className={`flex-1 rounded-md py-1 font-bold ${simSpeed === s ? 'bg-amber-400 text-slate-950' : 'bg-slate-800'}`}
              >
                {s}x
              </button>
            ))}
          </div>
        )}

        {showLiveMap && (
          <div className="min-h-[170px] flex-1">
            <Suspense fallback={null}>
              <LiveMap getPoints={session.getTrack} />
            </Suspense>
          </div>
        )}
      </div>

      {/* Controls stay pinned to the bottom */}
      <div className="shrink-0 border-t border-slate-800 bg-slate-950 p-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))]">
        <div className="grid grid-cols-3 gap-2">
          <button className={`${bar} ${paused ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800'}`} onClick={paused ? session.resume : session.pause}>
            {paused ? t('resume') : t('pause')}
          </button>
          <button className={`${bar} bg-slate-800`} onClick={session.skip} disabled={!snap.step || paused}>
            {t('nextStep')}
          </button>
          <button className={`${bar} bg-slate-800`} onClick={finishTap}>
            {t('finish')}
          </button>
        </div>
      </div>

      {(finishAsk || pending) && (
        <FinishDialog
          title={pending ? t('fin.done.title') : t('fin.title')}
          message={pending ? t('fin.done.msg') : t('fin.msg')}
          saveLabel={t('fin.save')}
          discardLabel={t('fin.discard')}
          continueLabel={pending ? undefined : t('fin.continue')}
          onSave={saveRun}
          onDiscard={onAbort}
          onContinue={pending ? undefined : keepRunning}
        />
      )}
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

import { useEffect, useState } from 'react';
import type { RunRecord } from './types/workout';
import AuthScreen from './auth/AuthScreen';
import { useAuth } from './auth/AuthProvider';
import BottomNav, { type Tab } from './components/layout/BottomNav';
import { ConfirmDialog } from './components/ui';
import { countAnonymousData, importAnonymousData, openDb, saveRun, seedIfEmpty } from './db/database';
import { useI18n } from './i18n';
import AccountPage from './pages/AccountPage';
import ActiveRunPage from './pages/ActiveRunPage';
import HistoryPage from './pages/HistoryPage';
import PlansPage, { type StartRequest } from './pages/PlansPage';
import RunDetailPage from './pages/RunDetailPage';
import { startSync } from './sync/cloud';

type View =
  | { name: 'tabs' }
  | { name: 'run'; req: StartRequest; key: number }
  | { name: 'detail'; id: string };

const AUTH_SEEN = 'rt.authSeen';
const MIN_SAVE_METERS = 10;
const safeGet = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const safeSet = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* ignore */
  }
};

export default function App() {
  const { t } = useI18n();
  const { configured, ready: authReady, user } = useAuth();
  const uid = user?.uid ?? null;

  const [dbFor, setDbFor] = useState<string | null>(null); // 'anon' | uid once that DB is open
  const [syncGo, setSyncGo] = useState(false);
  const [offer, setOffer] = useState<{ plans: number; runs: number } | null>(null);
  const [tab, setTab] = useState<Tab>('plans');
  const [view, setView] = useState<View>({ name: 'tabs' });
  const [authOpen, setAuthOpen] = useState(false);
  const [shortRun, setShortRun] = useState<RunRecord | null>(null);
  const [authSeen, setAuthSeen] = useState(() => safeGet(AUTH_SEEN) === '1');

  const dbKey = uid ?? 'anon';

  // Open the right local database whenever the signed-in user changes.
  useEffect(() => {
    if (!authReady) return;
    let cancelled = false;
    setDbFor(null);
    setSyncGo(false);
    setOffer(null);
    (async () => {
      openDb(uid);
      if (!uid) {
        await seedIfEmpty();
        if (!cancelled) setDbFor('anon');
        return;
      }
      // First sign-in on this device: offer to bring over runs recorded before signing in.
      let found = { plans: 0, runs: 0 };
      if (!safeGet(`rt.imported.${uid}`)) found = await countAnonymousData();
      if (cancelled) return;
      setDbFor(uid);
      if (found.plans + found.runs > 0) setOffer(found);
      else {
        safeSet(`rt.imported.${uid}`, '1');
        setSyncGo(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [authReady, uid]);

  // Two-way cloud sync while signed in.
  useEffect(() => {
    if (!uid || !syncGo || dbFor !== uid) return;
    return startSync(uid);
  }, [uid, syncGo, dbFor]);

  // Always lands on the run's summary, even if saving hit a problem.
  const persistRun = async (record: RunRecord) => {
    try {
      await saveRun(record);
    } catch (e) {
      console.error('saving run failed', e);
    }
    setTab('history');
    setView({ name: 'detail', id: record.id });
  };

  const finishAuthStep = () => {
    safeSet(AUTH_SEEN, '1');
    setAuthSeen(true);
    setAuthOpen(false);
  };

  if (!authReady) return <div className="p-6 text-slate-400">{t('loading')}</div>;

  // First launch with cloud configured: offer sign-in (can be skipped).
  if (configured && !user && !authSeen) return <AuthScreen canSkip onDone={finishAuthStep} />;
  if (authOpen) return <AuthScreen canSkip onDone={finishAuthStep} />;

  if (dbFor !== dbKey) return <div className="p-6 text-slate-400">{t('loading')}</div>;

  if (offer && uid) {
    const decide = async (yes: boolean) => {
      if (yes) await importAnonymousData();
      safeSet(`rt.imported.${uid}`, '1');
      setOffer(null);
      setSyncGo(true);
    };
    return (
      <ConfirmDialog
        title={t('imp.title')}
        message={t('imp.msg', { runs: offer.runs, plans: offer.plans })}
        confirmLabel={t('imp.yes')}
        cancelLabel={t('imp.no')}
        onConfirm={() => void decide(true)}
        onCancel={() => void decide(false)}
        tone="info"
      />
    );
  }

  if (view.name === 'run') {
    return (
      <ActiveRunPage
        key={`${dbKey}-${view.key}`}
        plan={view.req.plan}
        mode={view.req.mode}
        simSpeed={view.req.simSpeed}
        onAbort={() => setView({ name: 'tabs' })}
        onFinished={async (record) => {
          if (record.totalDistanceMeters < MIN_SAVE_METERS) return setShortRun(record);
          await persistRun(record);
        }}
      />
    );
  }

  if (shortRun) {
    return (
      <ConfirmDialog
        title={t('short.title')}
        message={t('short.msg', { m: Math.round(shortRun.totalDistanceMeters) })}
        confirmLabel={t('short.save')}
        cancelLabel={t('short.discard')}
        tone="info"
        onConfirm={() => {
          const r = shortRun;
          setShortRun(null);
          void persistRun(r);
        }}
        onCancel={() => {
          setShortRun(null);
          setView({ name: 'tabs' });
        }}
      />
    );
  }

  if (view.name === 'detail') {
    return <RunDetailPage key={dbKey} runId={view.id} onBack={() => setView({ name: 'tabs' })} />;
  }

  return (
    <div key={dbKey}>
      {tab === 'plans' && <PlansPage onStart={(req) => setView({ name: 'run', req, key: Date.now() })} />}
      {tab === 'history' && <HistoryPage onOpen={(id) => setView({ name: 'detail', id })} />}
      {tab === 'account' && <AccountPage onSignIn={() => setAuthOpen(true)} />}
      <BottomNav tab={tab} onChange={setTab} />
    </div>
  );
}

import { useEffect, useState } from 'react';
import BottomNav, { type Tab } from './components/layout/BottomNav';
import { saveRun, seedIfEmpty } from './db/database';
import { useI18n } from './i18n';
import ActiveRunPage from './pages/ActiveRunPage';
import HistoryPage from './pages/HistoryPage';
import PlansPage, { type StartRequest } from './pages/PlansPage';
import RunDetailPage from './pages/RunDetailPage';

type View =
  | { name: 'tabs' }
  | { name: 'run'; req: StartRequest; key: number }
  | { name: 'detail'; id: string };

export default function App() {
  const { t } = useI18n();
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState<Tab>('plans');
  const [view, setView] = useState<View>({ name: 'tabs' });

  useEffect(() => {
    void seedIfEmpty().then(() => setReady(true));
  }, []);

  if (!ready) return <div className="p-6 text-slate-400">{t('loading')}</div>;

  if (view.name === 'run') {
    return (
      <ActiveRunPage
        key={view.key}
        plan={view.req.plan}
        mode={view.req.mode}
        simSpeed={view.req.simSpeed}
        onAbort={() => setView({ name: 'tabs' })}
        onFinished={async (record) => {
          if (record.totalDistanceMeters < 10) return setView({ name: 'tabs' }); // nothing worth saving
          await saveRun(record);
          setTab('history');
          setView({ name: 'detail', id: record.id });
        }}
      />
    );
  }

  if (view.name === 'detail') {
    return <RunDetailPage runId={view.id} onBack={() => setView({ name: 'tabs' })} />;
  }

  return (
    <>
      {tab === 'plans' ? (
        <PlansPage onStart={(req) => setView({ name: 'run', req, key: Date.now() })} />
      ) : (
        <HistoryPage onOpen={(id) => setView({ name: 'detail', id })} />
      )}
      <BottomNav tab={tab} onChange={setTab} />
    </>
  );
}

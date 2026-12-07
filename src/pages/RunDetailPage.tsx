import { useEffect, useState } from 'react';
import RunSummaryView from '../components/summary/RunSummaryView';
import { btnGhost } from '../components/ui';
import { getRun } from '../db/database';
import type { RunRecord } from '../types/workout';

export default function RunDetailPage({ runId, onBack }: { runId: string; onBack: () => void }) {
  const [run, setRun] = useState<RunRecord | null | undefined>(undefined);
  useEffect(() => {
    void getRun(runId).then((r) => setRun(r ?? null));
  }, [runId]);
  return (
    <div className="mx-auto max-w-md space-y-3 p-4 pb-24">
      <button className={btnGhost} onClick={onBack}>← Back</button>
      {run === undefined ? <div className="text-slate-400">Loading…</div> : run === null ? <div>Run not found.</div> : <RunSummaryView run={run} />}
    </div>
  );
}

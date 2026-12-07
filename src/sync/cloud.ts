import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import { cloudHooks, db } from '../db/database';
import { makeSeedPlans } from '../db/seedPlans';
import { firestore } from '../firebase';
import type { GpsPoint, RunRecord, WorkoutPlan } from '../types/workout';

/**
 * Local-first sync. The UI always reads IndexedDB; Firestore mirrors it under
 *   users/{uid}/plans/{planId}
 *   users/{uid}/runs/{runId}                 (summary, splits, step breakdown)
 *   users/{uid}/runs/{runId}/tracks/{0000..} (GPS points in chunks, 1 MiB doc limit)
 */
const CHUNK = 800;

// ---------- status (for the Account page) ----------
export type SyncStatus = 'synced' | 'syncing' | 'offline';
let pending = 0;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());
export function getSyncStatus(): SyncStatus {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return 'offline';
  return pending > 0 ? 'syncing' : 'synced';
}
export function subscribeSyncStatus(fn: () => void): () => void {
  listeners.add(fn);
  window.addEventListener('online', fn);
  window.addEventListener('offline', fn);
  return () => {
    listeners.delete(fn);
    window.removeEventListener('online', fn);
    window.removeEventListener('offline', fn);
  };
}
function track(p: Promise<unknown>): void {
  pending++;
  notify();
  p.catch((e) => console.warn('cloud write failed', e)).finally(() => {
    pending--;
    notify();
  });
}

// ---------- paths ----------
const plansCol = (fs: Firestore, uid: string) => collection(fs, 'users', uid, 'plans');
const runsCol = (fs: Firestore, uid: string) => collection(fs, 'users', uid, 'runs');
const tracksCol = (fs: Firestore, uid: string, runId: string) => collection(fs, 'users', uid, 'runs', runId, 'tracks');
const chunkId = (n: number) => String(n).padStart(4, '0');

// ---------- writes ----------
function pushPlan(fs: Firestore, uid: string, plan: WorkoutPlan) {
  track(setDoc(doc(plansCol(fs, uid), plan.id), plan));
}

function pushRun(fs: Firestore, uid: string, run: RunRecord) {
  const { trackPoints, ...meta } = run;
  const batch = writeBatch(fs);
  const chunks = Math.ceil(trackPoints.length / CHUNK);
  for (let n = 0; n < chunks; n++) {
    batch.set(doc(tracksCol(fs, uid, run.id), chunkId(n)), { n, points: trackPoints.slice(n * CHUNK, (n + 1) * CHUNK) });
  }
  batch.set(doc(runsCol(fs, uid), run.id), { ...meta, trackChunks: chunks });
  track(batch.commit());
}

function removeRun(fs: Firestore, uid: string, run: RunRecord) {
  const batch = writeBatch(fs);
  const chunks = Math.ceil(run.trackPoints.length / CHUNK);
  for (let n = 0; n < chunks; n++) batch.delete(doc(tracksCol(fs, uid, run.id), chunkId(n)));
  batch.delete(doc(runsCol(fs, uid), run.id));
  track(batch.commit());
}

async function fetchTrack(fs: Firestore, uid: string, runId: string): Promise<GpsPoint[]> {
  const snap = await getDocs(query(tracksCol(fs, uid, runId), orderBy('n')));
  return snap.docs.flatMap((d) => d.data().points as GpsPoint[]);
}

// ---------- sync ----------
/** Starts two-way sync for a signed-in user. Returns a stop function. */
export function startSync(uid: string): () => void {
  const fs = firestore;
  if (!fs) return () => {};

  cloudHooks.savePlan = (p) => pushPlan(fs, uid, p);
  cloudHooks.deletePlan = (id) => track(deleteDoc(doc(plansCol(fs, uid), id)));
  cloudHooks.saveRun = (r) => pushRun(fs, uid, r);
  cloudHooks.deleteRun = (r) => removeRun(fs, uid, r);

  let plansReconciled = false;
  let runsReconciled = false;

  const unsubPlans = onSnapshot(plansCol(fs, uid), { includeMetadataChanges: true }, async (snap) => {
    for (const ch of snap.docChanges()) {
      if (ch.doc.metadata.hasPendingWrites) continue; // our own local write
      if (ch.type === 'removed') {
        await db.plans.delete(ch.doc.id);
        continue;
      }
      const remote = ch.doc.data() as WorkoutPlan;
      const local = await db.plans.get(ch.doc.id);
      if (!local || remote.updatedAt > local.updatedAt) await db.plans.put(remote);
    }
    // Reconcile once the server (not just the cache) has answered.
    if (!snap.metadata.fromCache && !plansReconciled) {
      plansReconciled = true;
      const remoteIds = new Set(snap.docs.map((d) => d.id));
      const locals = await db.plans.toArray();
      if (snap.empty && locals.length === 0) {
        const seeds = makeSeedPlans();
        await db.plans.bulkPut(seeds);
        seeds.forEach((p) => pushPlan(fs, uid, p));
      } else {
        locals.filter((p) => !remoteIds.has(p.id)).forEach((p) => pushPlan(fs, uid, p));
      }
    }
  });

  const unsubRuns = onSnapshot(runsCol(fs, uid), { includeMetadataChanges: true }, async (snap) => {
    for (const ch of snap.docChanges()) {
      if (ch.doc.metadata.hasPendingWrites) continue;
      if (ch.type === 'removed') {
        await db.runs.delete(ch.doc.id);
        continue;
      }
      if (await db.runs.get(ch.doc.id)) continue; // runs are immutable once saved
      const { trackChunks, ...meta } = ch.doc.data() as Omit<RunRecord, 'trackPoints'> & { trackChunks?: number };
      try {
        const trackPoints = trackChunks ? await fetchTrack(fs, uid, ch.doc.id) : [];
        await db.runs.put({ ...meta, trackPoints } as RunRecord);
      } catch (e) {
        console.warn('could not fetch track for run', ch.doc.id, e);
      }
    }
    if (!snap.metadata.fromCache && !runsReconciled) {
      runsReconciled = true;
      const remoteIds = new Set(snap.docs.map((d) => d.id));
      (await db.runs.toArray()).filter((r) => !remoteIds.has(r.id)).forEach((r) => pushRun(fs, uid, r));
    }
  });

  return () => {
    unsubPlans();
    unsubRuns();
    delete cloudHooks.savePlan;
    delete cloudHooks.deletePlan;
    delete cloudHooks.saveRun;
    delete cloudHooks.deleteRun;
  };
}

/** Deletes everything this user has stored in the cloud (used by "delete account"). */
export async function deleteCloudData(uid: string): Promise<void> {
  const fs = firestore;
  if (!fs) return;
  const plans = await getDocs(plansCol(fs, uid));
  for (const d of plans.docs) await deleteDoc(d.ref);
  const runs = await getDocs(runsCol(fs, uid));
  for (const r of runs.docs) {
    const tracks = await getDocs(tracksCol(fs, uid, r.id));
    for (const t of tracks.docs) await deleteDoc(t.ref);
    await deleteDoc(r.ref);
  }
}

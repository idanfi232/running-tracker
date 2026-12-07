import Dexie, { type Table } from 'dexie';
import type { RunRecord, WorkoutPlan } from '../types/workout';
import { makeSeedPlans } from './seedPlans';

export class TrackerDB extends Dexie {
  plans!: Table<WorkoutPlan, string>;
  runs!: Table<RunRecord, string>;

  constructor(name: string) {
    super(name);
    this.version(1).stores({
      plans: 'id, category, updatedAt',
      runs: 'id, category, planId, startedAt',
    });
  }
}

const ANON_NAME = 'running-tracker';
const userDbName = (uid: string) => `running-tracker-u-${uid}`;

/** The active local database. Signed-out use keeps the original DB; each user gets their own. */
export let db = new TrackerDB(ANON_NAME);

export function openDb(uid: string | null): TrackerDB {
  const name = uid ? userDbName(uid) : ANON_NAME;
  if (db.name === name) return db;
  db.close();
  db = new TrackerDB(name);
  return db;
}

/** Read-only peek at data created before sign-in (used for the one-time import offer). */
export async function countAnonymousData(): Promise<{ plans: number; runs: number }> {
  const anon = new TrackerDB(ANON_NAME);
  try {
    const plans = (await anon.plans.toArray()).filter((p) => !p.id.startsWith('seed-')).length;
    return { plans, runs: await anon.runs.count() };
  } finally {
    anon.close();
  }
}

export async function importAnonymousData(): Promise<void> {
  const anon = new TrackerDB(ANON_NAME);
  try {
    const [plans, runs] = await Promise.all([anon.plans.toArray(), anon.runs.toArray()]);
    // Skip untouched starter plans; they are seeded per account anyway.
    await db.plans.bulkPut(plans.filter((p) => !p.id.startsWith('seed-')));
    await db.runs.bulkPut(runs);
  } finally {
    anon.close();
  }
}

/** Seed the 3 starter plans on first launch (signed-out use only; accounts seed after cloud check). */
export async function seedIfEmpty(): Promise<void> {
  if ((await db.plans.count()) === 0) await db.plans.bulkAdd(makeSeedPlans());
}

/** Cloud sync registers itself here; local writes then mirror to Firestore. */
export const cloudHooks: {
  savePlan?: (p: WorkoutPlan) => void;
  deletePlan?: (id: string) => void;
  saveRun?: (r: RunRecord) => void;
  deleteRun?: (r: RunRecord) => void;
} = {};

/** Cloud mirroring is best-effort: a sync problem must never break a local save. */
const safe = (fn: () => void) => {
  try {
    fn();
  } catch (e) {
    console.warn('cloud sync call failed', e);
  }
};

export const listPlans = () => db.plans.orderBy('updatedAt').reverse().toArray();

export async function savePlan(p: WorkoutPlan): Promise<void> {
  const rec = { ...p, updatedAt: new Date().toISOString() };
  await db.plans.put(rec);
  safe(() => cloudHooks.savePlan?.(rec));
}

export async function deletePlan(id: string): Promise<void> {
  await db.plans.delete(id);
  safe(() => cloudHooks.deletePlan?.(id));
}

export async function saveRun(r: RunRecord): Promise<void> {
  await db.runs.put(r);
  safe(() => cloudHooks.saveRun?.(r));
}

export const getRun = (id: string) => db.runs.get(id);

export async function deleteRun(id: string): Promise<void> {
  const r = await db.runs.get(id);
  await db.runs.delete(id);
  if (r) safe(() => cloudHooks.deleteRun?.(r));
}

export const listRuns = () => db.runs.orderBy('startedAt').reverse().toArray();

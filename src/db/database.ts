import Dexie, { type Table } from 'dexie';
import type { RunRecord, WorkoutPlan } from '../types/workout';
import { makeSeedPlans } from './seedPlans';

class TrackerDB extends Dexie {
  plans!: Table<WorkoutPlan, string>;
  runs!: Table<RunRecord, string>;

  constructor() {
    super('running-tracker');
    this.version(1).stores({
      plans: 'id, category, updatedAt',
      runs: 'id, category, planId, startedAt',
    });
  }
}

export const db = new TrackerDB();

/** Seed the 3 starter plans on first launch only. */
export async function seedIfEmpty(): Promise<void> {
  if ((await db.plans.count()) === 0) await db.plans.bulkAdd(makeSeedPlans());
}

export const listPlans = () => db.plans.orderBy('updatedAt').reverse().toArray();
export const savePlan = (p: WorkoutPlan) => db.plans.put({ ...p, updatedAt: new Date().toISOString() });
export const deletePlan = (id: string) => db.plans.delete(id);

export const saveRun = (r: RunRecord) => db.runs.put(r);
export const getRun = (id: string) => db.runs.get(id);
export const deleteRun = (id: string) => db.runs.delete(id);
export const listRuns = () => db.runs.orderBy('startedAt').reverse().toArray();

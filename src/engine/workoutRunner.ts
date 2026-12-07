import type {
  ExecutedStepSummary,
  GpsPoint,
  KmSplit,
  RunRecord,
  StepKind,
  WorkoutCategory,
  WorkoutPlan,
  WorkoutStep,
} from '../types/workout';
import {
  DEFAULT_GPS_FILTER,
  ElevationTracker,
  GpsFilter,
  PaceSmoother,
  type GpsFilterConfig,
  type RawPosition,
} from '../utils/geo';
import { flattenPlan } from './flattenPlan';

export type RunState = 'idle' | 'running' | 'paused' | 'completed';

export type RunEvent =
  | { type: 'step_change'; completed: ExecutedStepSummary; next: WorkoutStep }
  | { type: 'split'; split: KmSplit }
  | {
      type: 'distance_alert';
      distanceMeters: number;
      lastPaceSecPerKm: number;
      avgPaceSecPerKm: number;
    }
  | {
      type: 'complete';
      totalDistanceMeters: number;
      totalDurationSeconds: number;
      avgPaceSecPerKm: number;
    };

export interface RunSnapshot {
  state: RunState;
  totalDistanceMeters: number;
  totalElapsedSeconds: number;
  currentPaceSecPerKm: number | null;
  avgPaceSecPerKm: number | null;
  lastKmPaceSecPerKm: number | null;
  elevationGainMeters: number;
  elevationLossMeters: number;
  currentAltitudeMeters: number | null;
  lastAccuracyMeters: number | null;
  step: {
    step: WorkoutStep;
    index: number;
    total: number;
    distanceMeters: number;
    elapsedSeconds: number;
    /** meters left (distance steps) or seconds left (duration steps) */
    remaining: number;
    progress: number; // 0..1
    paceSecPerKm: number | null;
  } | null;
}

export interface RunnerOptions {
  plan: WorkoutPlan | null; // null => free run
  filter?: GpsFilterConfig;
  id?: string;
}

const KM = 1000;
const EPS = 1e-9;

/** Detects crossings of every k*interval distance marker within a segment. */
class MarkerTracker {
  private next: number;
  constructor(private interval: number) {
    this.next = interval;
  }
  crossings(prevD: number, newD: number, prevT: number, newT: number) {
    const out: { distance: number; t: number }[] = [];
    if (this.interval <= 0 || newD <= prevD) return out;
    while (this.next <= newD + EPS) {
      const frac = (this.next - prevD) / (newD - prevD);
      out.push({ distance: this.next, t: prevT + Math.min(1, Math.max(0, frac)) * (newT - prevT) });
      this.next += this.interval;
    }
    return out;
  }
}

const paceOf = (seconds: number, meters: number) => (meters > 0 ? (seconds / meters) * KM : 0);

/**
 * Pure, clock-injected workout state machine. No browser APIs: feed it
 * positions and ticks (real GPS or the simulator) and it returns events.
 * Time is "moving time": it only accrues while state === 'running'.
 */
export class WorkoutRunner {
  readonly steps: WorkoutStep[];
  private plan: WorkoutPlan | null;
  private id: string;

  private state: RunState = 'idle';
  private startedAtMs = 0;
  private finishedAtMs = 0;
  private lastClock: number | null = null;

  private elapsedMs = 0;
  private totalDist = 0;
  private lastFixElapsedMs = 0;
  private lastAccuracy: number | null = null;

  private stepIndex = 0;
  private stepStartMs = 0;
  private stepDist = 0;
  private stepGain = 0;

  private gain = 0;
  private loss = 0;

  private filter: GpsFilter;
  private pace = new PaceSmoother();
  private elev = new ElevationTracker();
  private splitMarker = new MarkerTracker(KM);
  private alertMarker: MarkerTracker;
  private alertLastT = 0;
  private alertLastDist = 0;
  private wallNow = 0;

  private splitStartT = 0;
  private splitGain = 0;
  private splitLoss = 0;
  private splitKindDist: Partial<Record<StepKind, number>> = {};

  readonly splits: KmSplit[] = [];
  readonly stepSummaries: ExecutedStepSummary[] = [];
  readonly trackPoints: GpsPoint[] = [];

  constructor(opts: RunnerOptions) {
    this.plan = opts.plan;
    this.steps = opts.plan ? flattenPlan(opts.plan) : [];
    this.id = opts.id ?? globalThis.crypto.randomUUID();
    this.filter = new GpsFilter(opts.filter ?? DEFAULT_GPS_FILTER);
    this.alertMarker = new MarkerTracker(opts.plan ? opts.plan.alertIntervalMeters : KM);
  }

  get currentStep(): WorkoutStep | null {
    return this.steps[this.stepIndex] ?? null;
  }

  // ---------- lifecycle ----------

  start(now: number): void {
    if (this.state !== 'idle') return;
    this.state = 'running';
    this.startedAtMs = now;
    this.wallNow = now;
    this.lastClock = now;
  }

  pause(now: number): RunEvent[] {
    const ev = this.advance(now);
    if (this.state === 'running') this.state = 'paused';
    return ev;
  }

  resume(now: number): void {
    if (this.state !== 'paused') return;
    this.state = 'running';
    this.lastClock = now;
    this.filter.reset();
    this.pace.reset();
  }

  /** Advance the clock (call ~1/s from a timer). Handles duration-step transitions. */
  tick(now: number): RunEvent[] {
    return this.advance(now);
  }

  skipStep(now: number): RunEvent[] {
    const events = this.advance(now);
    if (this.state !== 'running' || !this.currentStep) return events;
    this.completeStep(this.elapsedMs, events);
    return events;
  }

  finish(now: number): RunEvent[] {
    const events = this.advance(now);
    if (this.state === 'running' || this.state === 'paused') {
      if (this.currentStep && (this.stepDist > 0 || this.elapsedMs > this.stepStartMs)) {
        this.recordStepSummary(this.elapsedMs);
      }
      this.finalize(this.elapsedMs, events);
    }
    return events;
  }

  // ---------- inputs ----------

  onPosition(p: RawPosition): RunEvent[] {
    const events = this.advance(p.timestamp);
    if (this.state !== 'running') return events;

    this.lastAccuracy = p.accuracy;
    const res = this.filter.process(p);
    if (!res.accepted) return events;

    const delta = res.deltaMeters;
    const prevDist = this.totalDist;
    const prevT = this.lastFixElapsedMs;
    let nowT = this.elapsedMs;

    // Elevation (attributed to the step active at the start of this segment).
    const e = this.elev.update(p.altitude);
    this.gain += e.gain;
    this.loss += e.loss;
    this.stepGain += e.gain;
    this.splitGain += e.gain;
    this.splitLoss += e.loss;

    // Step progress, with exact carry-over of excess meters into the next step.
    let remaining = delta;
    let consumed = 0;
    let finished = false;
    while (remaining > EPS) {
      const step = this.currentStep;
      const kind: StepKind = step?.kind ?? 'work';
      if (!step || step.targetType !== 'distance') {
        this.stepDist += remaining;
        this.splitKindDist[kind] = (this.splitKindDist[kind] ?? 0) + remaining;
        consumed += remaining;
        remaining = 0;
        break;
      }
      const need = step.targetValue - this.stepDist;
      if (remaining >= need - EPS) {
        const take = Math.max(0, need);
        this.splitKindDist[kind] = (this.splitKindDist[kind] ?? 0) + take;
        consumed += take;
        remaining -= take;
        this.stepDist = step.targetValue;
        const crossT = prevT + (delta > 0 ? consumed / delta : 1) * (nowT - prevT);
        const last = this.completeStep(crossT, events);
        if (last) {
          nowT = crossT;
          finished = true;
          break;
        }
      } else {
        this.stepDist += remaining;
        this.splitKindDist[kind] = (this.splitKindDist[kind] ?? 0) + remaining;
        consumed += remaining;
        remaining = 0;
      }
    }

    const effDelta = finished ? consumed : delta;
    this.totalDist = prevDist + effDelta;
    this.lastFixElapsedMs = nowT;
    this.pace.add(p.timestamp, this.totalDist);

    for (const c of this.splitMarker.crossings(prevDist, this.totalDist, prevT, nowT)) {
      this.cutSplit(c.t, events);
    }
    for (const c of this.alertMarker.crossings(prevDist, this.totalDist, prevT, nowT)) {
      const lastPace = paceOf((c.t - this.alertLastT) / 1000, c.distance - this.alertLastDist);
      events.push({
        type: 'distance_alert',
        distanceMeters: c.distance,
        lastPaceSecPerKm: lastPace,
        avgPaceSecPerKm: paceOf(c.t / 1000, c.distance),
      });
      this.alertLastT = c.t;
      this.alertLastDist = c.distance;
    }

    this.trackPoints.push({
      timestamp: p.timestamp,
      lat: p.lat,
      lng: p.lng,
      altitude: p.altitude,
      accuracy: p.accuracy,
      cumulativeDistanceMeters: this.totalDist,
      stepIndex: this.stepIndex,
    });

    if (finished) this.finalize(nowT, events);
    return events;
  }

  // ---------- outputs ----------

  snapshot(): RunSnapshot {
    const step = this.currentStep;
    const stepElapsedS = Math.max(0, (this.elapsedMs - this.stepStartMs) / 1000);
    const totalS = this.elapsedMs / 1000;
    const lastFull = [...this.splits].reverse().find((s) => s.distanceMeters >= KM - 1);
    let stepInfo: RunSnapshot['step'] = null;
    if (step) {
      const isDist = step.targetType === 'distance';
      const done = isDist ? this.stepDist : stepElapsedS;
      stepInfo = {
        step,
        index: this.stepIndex,
        total: this.steps.length,
        distanceMeters: this.stepDist,
        elapsedSeconds: stepElapsedS,
        remaining: Math.max(0, step.targetValue - done),
        progress: Math.min(1, done / step.targetValue),
        paceSecPerKm: this.stepDist > 1 ? paceOf(stepElapsedS, this.stepDist) : null,
      };
    }
    return {
      state: this.state,
      totalDistanceMeters: this.totalDist,
      totalElapsedSeconds: totalS,
      currentPaceSecPerKm: this.pace.paceSecPerKm(this.lastClock ?? undefined),
      avgPaceSecPerKm: this.totalDist > 1 ? paceOf(totalS, this.totalDist) : null,
      lastKmPaceSecPerKm: lastFull ? lastFull.avgPaceSecPerKm : null,
      elevationGainMeters: this.gain,
      elevationLossMeters: this.loss,
      currentAltitudeMeters: this.elev.currentAltitude,
      lastAccuracyMeters: this.lastAccuracy,
      step: stepInfo,
    };
  }

  buildRecord(): RunRecord {
    const totalS = this.elapsedMs / 1000;
    return {
      id: this.id,
      planId: this.plan?.id,
      planName: this.plan?.name ?? 'Free Run', // English data; UI localises when planId is absent
      category: (this.plan?.category ?? 'volume') as WorkoutCategory,
      startedAt: new Date(this.startedAtMs).toISOString(),
      finishedAt: new Date(this.finishedAtMs || this.startedAtMs + this.elapsedMs).toISOString(),
      totalDistanceMeters: this.totalDist,
      totalDurationSeconds: totalS,
      avgPaceSecPerKm: paceOf(totalS, this.totalDist),
      elevationGainMeters: this.gain,
      elevationLossMeters: this.loss,
      kmSplits: [...this.splits],
      stepSummaries: [...this.stepSummaries],
      trackPoints: [...this.trackPoints],
    };
  }

  // ---------- internals ----------

  /** Accrue moving time and complete any elapsed duration steps. */
  private advance(now: number): RunEvent[] {
    const events: RunEvent[] = [];
    this.wallNow = Math.max(this.wallNow, now);
    if (this.state !== 'running' || this.lastClock === null) return events;
    if (now > this.lastClock) {
      this.elapsedMs += now - this.lastClock;
      this.lastClock = now;
    }
    for (;;) {
      const step = this.currentStep;
      if (!step || step.targetType !== 'duration') break;
      const endT = this.stepStartMs + step.targetValue * 1000;
      if (this.elapsedMs < endT - EPS) break;
      const last = this.completeStep(endT, events);
      if (last) {
        this.finalize(endT, events);
        break;
      }
    }
    return events;
  }

  private recordStepSummary(endT: number): ExecutedStepSummary | null {
    const step = this.currentStep;
    if (!step) return null;
    const dur = Math.max(0, (endT - this.stepStartMs) / 1000);
    const summary: ExecutedStepSummary = {
      stepIndex: step.index,
      kind: step.kind,
      repNumber: step.repNumber,
      totalReps: step.totalReps,
      label: step.label,
      targetType: step.targetType,
      targetValue: step.targetValue,
      actualDistanceMeters: this.stepDist,
      actualDurationSeconds: dur,
      avgPaceSecPerKm: paceOf(dur, this.stepDist),
      elevationGainMeters: this.stepGain,
    };
    this.stepSummaries.push(summary);
    return summary;
  }

  /** Records the current step and advances. Returns true if it was the last step. */
  private completeStep(endT: number, events: RunEvent[]): boolean {
    const summary = this.recordStepSummary(endT);
    if (!summary) return false;
    const nextIdx = this.stepIndex + 1;
    if (nextIdx >= this.steps.length) return true;
    this.stepIndex = nextIdx;
    this.stepStartMs = endT;
    this.stepDist = 0;
    this.stepGain = 0;
    events.push({ type: 'step_change', completed: summary, next: this.steps[nextIdx] });
    return false;
  }

  private cutSplit(t: number, events: RunEvent[]): void {
    const dur = (t - this.splitStartT) / 1000;
    const split: KmSplit = {
      kmNumber: this.splits.length + 1,
      distanceMeters: KM,
      durationSeconds: dur,
      avgPaceSecPerKm: dur,
      elevationGainMeters: this.splitGain,
      elevationLossMeters: this.splitLoss,
      primaryStepKind: this.primaryKind(),
    };
    this.splits.push(split);
    this.splitStartT = t;
    this.splitGain = 0;
    this.splitLoss = 0;
    this.splitKindDist = {};
    events.push({ type: 'split', split });
  }

  private primaryKind(): StepKind {
    let best: StepKind = this.currentStep?.kind ?? 'work';
    let bestD = -1;
    for (const [k, d] of Object.entries(this.splitKindDist) as [StepKind, number][]) {
      if (d > bestD) {
        best = k;
        bestD = d;
      }
    }
    return best;
  }

  private finalize(endT: number, events: RunEvent[]): void {
    if (this.state === 'completed') return;
    this.elapsedMs = endT;
    // Final partial km
    const partial = this.totalDist - this.splits.length * KM;
    if (partial >= 1) {
      const dur = (endT - this.splitStartT) / 1000;
      this.splits.push({
        kmNumber: this.splits.length + 1,
        distanceMeters: partial,
        durationSeconds: dur,
        avgPaceSecPerKm: paceOf(dur, partial),
        elevationGainMeters: this.splitGain,
        elevationLossMeters: this.splitLoss,
        primaryStepKind: this.primaryKind(),
      });
    }
    this.state = 'completed';
    this.finishedAtMs = this.wallNow;
    const totalS = endT / 1000;
    events.push({
      type: 'complete',
      totalDistanceMeters: this.totalDist,
      totalDurationSeconds: totalS,
      avgPaceSecPerKm: paceOf(totalS, this.totalDist),
    });
  }

}

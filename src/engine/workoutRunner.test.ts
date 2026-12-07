import { describe, expect, it } from 'vitest';
import { makeSeedPlans } from '../db/seedPlans';
import { flattenPlan } from './flattenPlan';
import { GpsSimulator } from './simulator';
import { announcementFor } from './announcements';
import { WorkoutRunner, type RunEvent } from './workoutRunner';
import { ElevationTracker, GpsFilter, PaceSmoother, haversineMeters } from '../utils/geo';
import { formatPace, formatDuration } from '../utils/formatters';

const [intervals, timeRest, volume] = makeSeedPlans('2026-01-01T00:00:00.000Z');
const T0 = 1_700_000_000_000;

function runAll(runner: WorkoutRunner, sim: GpsSimulator, maxSeconds = 20000) {
  const events: RunEvent[] = [];
  runner.start(T0);
  runner.onPosition(sim.next());
  for (let i = 0; i < maxSeconds && runner.snapshot().state === 'running'; i++) {
    events.push(...runner.onPosition(sim.next()));
  }
  return events;
}

describe('flattenPlan', () => {
  it('1km intervals: warmup + 5 work + 4 rest + cooldown (no rest after last rep)', () => {
    const steps = flattenPlan(intervals);
    expect(steps.map((s) => s.kind)).toEqual([
      'warmup', 'work', 'rest', 'work', 'rest', 'work', 'rest', 'work', 'rest', 'work', 'cooldown',
    ]);
    expect(steps.map((s) => s.index)).toEqual(steps.map((_, i) => i));
  });
  it('steady run is a single step', () => {
    expect(flattenPlan(volume)).toHaveLength(1);
  });
});

describe('geo utils', () => {
  it('haversine ~111.2 km per degree latitude', () => {
    const d = haversineMeters({ lat: 0, lng: 0 }, { lat: 1, lng: 0 });
    expect(d).toBeGreaterThan(111_000);
    expect(d).toBeLessThan(111_400);
  });
  it('filter rejects poor accuracy, jitter and speed outliers', () => {
    const f = new GpsFilter();
    const base = { lat: 32, lng: 34, altitude: null };
    expect(f.process({ ...base, timestamp: 0, accuracy: 30 })).toMatchObject({ accepted: false, reason: 'accuracy' });
    expect(f.process({ ...base, timestamp: 1000, accuracy: 5 }).accepted).toBe(true);
    expect(f.process({ ...base, timestamp: 2000, accuracy: 5 })).toMatchObject({ accepted: false, reason: 'jitter' });
    expect(f.process({ ...base, lat: 32.01, timestamp: 3000, accuracy: 5 })).toMatchObject({ accepted: false, reason: 'outlier' });
  });
  it('pace smoother ~ steady pace', () => {
    const p = new PaceSmoother();
    for (let t = 0; t <= 30; t++) p.add(t * 1000, t * 4); // 4 m/s = 250 s/km
    expect(p.paceSecPerKm()).toBeCloseTo(250, 0);
  });
  it('pace smoother returns null when stationary', () => {
    const p = new PaceSmoother();
    for (let t = 0; t <= 30; t++) p.add(t * 1000, 100);
    expect(p.paceSecPerKm()).toBeNull();
  });
  it('elevation uses hysteresis: noise ignored, real climb counted', () => {
    const e = new ElevationTracker();
    let gain = 0;
    for (const a of [100, 101, 99.5, 100.5, 100, 100.8]) gain += e.update(a).gain;
    expect(gain).toBe(0);
    for (let i = 0; i < 30; i++) gain += e.update(100 + i).gain; // climb ~30 m
    expect(gain).toBeGreaterThan(20);
    expect(gain).toBeLessThanOrEqual(30);
  });
});

describe('formatters', () => {
  it('formats pace and duration', () => {
    expect(formatPace(272)).toBe('4:32');
    expect(formatPace(null)).toBe('--:--');
    expect(formatDuration(3725)).toBe('1:02:05');
  });
});

describe('WorkoutRunner – 1km intervals', () => {
  const runner = new WorkoutRunner({ plan: intervals, id: 't1' });
  const events = runAll(runner, new GpsSimulator(T0 - 1000, { speedAt: () => 4 }));
  const rec = runner.buildRecord();

  it('completes with all 11 steps summarized', () => {
    expect(runner.snapshot().state).toBe('completed');
    expect(rec.stepSummaries).toHaveLength(11);
  });
  it('step distances are exact (excess carried over)', () => {
    for (const s of rec.stepSummaries) expect(s.actualDistanceMeters).toBeCloseTo(s.targetValue, 6);
    const sum = rec.stepSummaries.reduce((a, s) => a + s.actualDistanceMeters, 0);
    expect(rec.totalDistanceMeters).toBeCloseTo(sum, 6);
    expect(rec.totalDistanceMeters).toBeCloseTo(1000 + 5 * 1000 + 4 * 100 + 1000, 6);
  });
  it('step durations sum to total time and pace is right (4 m/s = 250 s/km)', () => {
    const sum = rec.stepSummaries.reduce((a, s) => a + s.actualDurationSeconds, 0);
    expect(sum).toBeCloseTo(rec.totalDurationSeconds, 6);
    expect(rec.avgPaceSecPerKm).toBeCloseTo(250, 1);
    expect(rec.stepSummaries[0].avgPaceSecPerKm).toBeCloseTo(250, 1);
  });
  it('emits 10 step_change events and a single complete event', () => {
    expect(events.filter((e) => e.type === 'step_change')).toHaveLength(10);
    expect(events.filter((e) => e.type === 'complete')).toHaveLength(1);
  });
  it('km splits: floor(total km) full splits plus partial; sum equals total', () => {
    const full = rec.kmSplits.filter((s) => s.distanceMeters === 1000);
    expect(full).toHaveLength(7);
    for (const s of full) expect(s.avgPaceSecPerKm).toBeCloseTo(250, 1);
    const sumD = rec.kmSplits.reduce((a, s) => a + s.distanceMeters, 0);
    expect(sumD).toBeCloseTo(rec.totalDistanceMeters, 6);
    const sumT = rec.kmSplits.reduce((a, s) => a + s.durationSeconds, 0);
    expect(sumT).toBeCloseTo(rec.totalDurationSeconds, 6);
  });
  it('distance alerts every 1000 m', () => {
    const alerts = events.filter((e) => e.type === 'distance_alert');
    expect(alerts).toHaveLength(7);
  });
});

describe('WorkoutRunner – time-based rest', () => {
  it('rest ends after 30 s of moving time and next rep starts', () => {
    const runner = new WorkoutRunner({ plan: timeRest, id: 't2' });
    const events = runAll(runner, new GpsSimulator(T0 - 1000, { speedAt: () => 4 }));
    const rec = runner.buildRecord();
    const rests = rec.stepSummaries.filter((s) => s.kind === 'rest');
    expect(rests).toHaveLength(5);
    for (const r of rests) expect(r.actualDurationSeconds).toBeCloseTo(30, 6);
    expect(events.filter((e) => e.type === 'complete')).toHaveLength(1);
    // time-based rest moving at 4 m/s covers ~120 m
    expect(rests[0].actualDistanceMeters).toBeGreaterThan(100);
  });
});

describe('WorkoutRunner – controls', () => {
  it('pause freezes time and distance; resume does not count the gap', () => {
    const runner = new WorkoutRunner({ plan: volume, id: 't3' });
    const sim = new GpsSimulator(T0 - 1000, { speedAt: () => 4 });
    runner.start(T0);
    runner.onPosition(sim.next());
    for (let i = 0; i < 10; i++) runner.onPosition(sim.next());
    const before = runner.snapshot();
    runner.pause(T0 + 10_000);
    for (let i = 0; i < 20; i++) sim.next(); // moved while paused, ignored
    runner.tick(T0 + 40_000);
    expect(runner.snapshot().totalElapsedSeconds).toBeCloseTo(before.totalElapsedSeconds, 6);
    runner.resume(T0 + 40_000);
    runner.onPosition(sim.next()); // re-anchor, zero delta
    expect(runner.snapshot().totalDistanceMeters).toBeCloseTo(before.totalDistanceMeters, 6);
    runner.onPosition(sim.next());
    expect(runner.snapshot().totalDistanceMeters).toBeCloseTo(before.totalDistanceMeters + 4, 3);
  });

  it('skipStep advances immediately with a partial summary', () => {
    const runner = new WorkoutRunner({ plan: intervals, id: 't4' });
    const sim = new GpsSimulator(T0 - 1000, { speedAt: () => 4 });
    runner.start(T0);
    runner.onPosition(sim.next());
    for (let i = 0; i < 50; i++) runner.onPosition(sim.next());
    const ev = runner.skipStep(T0 + 50_000);
    expect(ev[0]).toMatchObject({ type: 'step_change' });
    expect(runner.snapshot().step?.index).toBe(1);
    expect(runner.stepSummaries[0].actualDistanceMeters).toBeCloseTo(200, 1);
  });

  it('free run records 1 km splits and finish() adds the partial', () => {
    const runner = new WorkoutRunner({ plan: null, id: 't5' });
    const sim = new GpsSimulator(T0 - 1000, { speedAt: () => 4 });
    runner.start(T0);
    runner.onPosition(sim.next());
    for (let i = 0; i < 700; i++) runner.onPosition(sim.next()); // 2800 m
    runner.finish(T0 + 700_000);
    const rec = runner.buildRecord();
    expect(rec.planName).toBe('Free Run');
    expect(rec.kmSplits).toHaveLength(3);
    expect(rec.kmSplits[2].distanceMeters).toBeCloseTo(800, 1);
    expect(rec.stepSummaries).toHaveLength(0);
  });

  it('elevation gain is tracked in totals, steps and splits', () => {
    const runner = new WorkoutRunner({ plan: volume, id: 't6' });
    const sim = new GpsSimulator(T0 - 1000, { speedAt: () => 4, altitudeAt: (d) => 20 + d * 0.05 });
    runAll(runner, sim, 1000); // ~4 km, climbing 5 m per 100 m
    const rec = runner.buildRecord();
    expect(rec.elevationGainMeters).toBeGreaterThan(150);
    expect(rec.kmSplits[0].elevationGainMeters).toBeGreaterThan(40);
    expect(rec.elevationLossMeters).toBe(0);
  });
});

describe('announcements', () => {
  it('speaks step changes and km alerts', () => {
    const runner = new WorkoutRunner({ plan: intervals, id: 't7' });
    const events = runAll(runner, new GpsSimulator(T0 - 1000, { speedAt: () => 4 }));
    const texts = events.map((e) => announcementFor(e, 'en')).filter(Boolean) as string[];
    expect(texts.some((t) => t.includes('Rep 2 of 5, 1 kilometer fast'))).toBe(true);
    expect(texts.some((t) => t.includes('Starting 100 meters rest'))).toBe(true);
    expect(texts.some((t) => t.includes('4 minutes 10 seconds'))).toBe(true);
    expect(texts[texts.length - 1]).toContain('Workout complete');
  });
  it('speaks Hebrew when asked', () => {
    const runner = new WorkoutRunner({ plan: intervals, id: 't8' });
    const events = runAll(runner, new GpsSimulator(T0 - 1000, { speedAt: () => 4 }));
    const texts = events.map((e) => announcementFor(e, 'he')).filter(Boolean) as string[];
    expect(texts.some((t) => t.includes('חזרה 2 מתוך 5, קילומטר אחד מהר'))).toBe(true);
    expect(texts.some((t) => t.includes('100 מטרים'))).toBe(true);
    expect(texts.some((t) => t.includes('4 דקות ו10 שניות'))).toBe(true);
    expect(texts[texts.length - 1]).toContain('האימון הסתיים');
  });
});

describe('custom step list (3 km regular, 2 km fast, 2 km regular)', () => {
  const now = '2026-01-01T00:00:00.000Z';
  const plan = {
    ...intervals,
    id: 'custom-1',
    name: '3-2-2',
    steps: [
      { id: 'a', kind: 'steady' as const, targetType: 'distance' as const, targetValue: 3000 },
      { id: 'b', kind: 'work' as const, targetType: 'distance' as const, targetValue: 2000 },
      { id: 'c', kind: 'steady' as const, targetType: 'distance' as const, targetValue: 2000 },
    ],
    createdAt: now,
    updatedAt: now,
  };
  it('flattens to the listed steps in order', () => {
    const steps = flattenPlan(plan);
    expect(steps.map((s) => [s.kind, s.targetValue])).toEqual([
      ['steady', 3000],
      ['work', 2000],
      ['steady', 2000],
    ]);
  });
  it('runs all three steps with exact distances and announces each change', () => {
    const runner = new WorkoutRunner({ plan, id: 'c1' });
    const events = runAll(runner, new GpsSimulator(T0 - 1000, { speedAt: () => 4 }));
    const rec = runner.buildRecord();
    expect(rec.stepSummaries.map((s) => Math.round(s.actualDistanceMeters))).toEqual([3000, 2000, 2000]);
    expect(rec.totalDistanceMeters).toBeCloseTo(7000, 6);
    const texts = events.map((e) => announcementFor(e, 'en')).filter(Boolean) as string[];
    expect(texts.some((t) => t.includes('Fast, 2 kilometers'))).toBe(true);
    expect(texts.some((t) => t.includes('Regular pace, 2 kilometers'))).toBe(true);
  });
});

describe('repeat blocks inside a step list', () => {
  const now = '2026-01-01T00:00:00.000Z';
  const leaf = (id: string, kind: 'warmup' | 'work' | 'rest' | 'steady', targetType: 'distance' | 'duration', targetValue: number) =>
    ({ id, kind, targetType, targetValue });
  const plan = {
    ...intervals,
    id: 'blk',
    name: 'warmup + 5x + steady',
    steps: [
      leaf('w', 'warmup', 'distance', 2000),
      {
        id: 'r',
        kind: 'repeat' as const,
        repetitions: 5,
        skipLastRest: true,
        steps: [leaf('f', 'work', 'distance', 1000), leaf('z', 'rest', 'duration', 30)],
      },
      leaf('s', 'steady', 'distance', 2000),
    ],
    createdAt: now,
    updatedAt: now,
  };
  it('expands repetitions in order and numbers the reps', () => {
    const steps = flattenPlan(plan);
    expect(steps.map((s) => s.kind)).toEqual([
      'warmup', 'work', 'rest', 'work', 'rest', 'work', 'rest', 'work', 'rest', 'work', 'steady',
    ]);
    expect(steps[1]).toMatchObject({ repNumber: 1, totalReps: 5 });
    expect(steps[9]).toMatchObject({ kind: 'work', repNumber: 5, totalReps: 5 });
  });
  it('keeps the last rest when skipLastRest is false', () => {
    const p2 = { ...plan, steps: [{ ...(plan.steps![1] as object), skipLastRest: false }] } as typeof plan;
    expect(flattenPlan(p2).filter((s) => s.kind === 'rest')).toHaveLength(5);
  });
  it('runs end to end with exact distances', () => {
    const runner = new WorkoutRunner({ plan, id: 'b1' });
    runAll(runner, new GpsSimulator(T0 - 1000, { speedAt: () => 4 }));
    const rec = runner.buildRecord();
    expect(rec.stepSummaries).toHaveLength(11);
    expect(rec.stepSummaries.filter((s) => s.kind === 'rest').every((s) => Math.abs(s.actualDurationSeconds - 30) < 1e-6)).toBe(true);
    expect(rec.stepSummaries[10].actualDistanceMeters).toBeCloseTo(2000, 6);
  });
});

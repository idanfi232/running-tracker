import type { StepConfig, WorkoutPlan } from '../types/workout';

const off: StepConfig = { enabled: false, targetType: 'distance', targetValue: 0 };
const dist = (m: number): StepConfig => ({ enabled: true, targetType: 'distance', targetValue: m });

export function makeSeedPlans(now = new Date().toISOString()): WorkoutPlan[] {
  return [
    {
      id: 'seed-1km-intervals',
      name: '1km Intervals',
      category: 'intervals',
      alertIntervalMeters: 1000,
      warmup: dist(1000),
      work: { targetType: 'distance', targetValue: 1000 },
      rest: { ...dist(100), restMode: 'easy_jog' },
      repetitions: 5,
      cooldown: dist(1000),
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'seed-time-rest-intervals',
      name: 'Time-Rest Intervals',
      category: 'intervals',
      alertIntervalMeters: 1000,
      warmup: dist(1000),
      work: { targetType: 'distance', targetValue: 1000 },
      rest: { enabled: true, targetType: 'duration', targetValue: 30, restMode: 'walk' },
      repetitions: 6,
      cooldown: dist(1000),
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'seed-steady-volume',
      name: 'Steady Volume Run',
      category: 'volume',
      alertIntervalMeters: 1000,
      warmup: off,
      work: { targetType: 'distance', targetValue: 8000 },
      rest: { ...off },
      repetitions: 1,
      cooldown: off,
      createdAt: now,
      updatedAt: now,
    },
  ];
}

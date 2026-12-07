import type { CustomStep, WorkoutPlan, WorkoutStep } from '../types/workout';

/**
 * Flatten a plan into ordered executable steps:
 * [Warm-up, Rep1 Work, Rep1 Rest, ..., RepN Work, Cool-down]
 * Convention: no rest after the final rep (cool-down follows directly).
 */
export function flattenPlan(plan: WorkoutPlan): WorkoutStep[] {
  const steps: WorkoutStep[] = [];
  const push = (s: Omit<WorkoutStep, 'index'>) => steps.push({ ...s, index: steps.length });

  // Custom free-form list, e.g. 3 km regular -> 2 km fast -> 2 km regular.
  if (plan.steps !== undefined) {
    const pushLeaf = (c: CustomStep, repNumber?: number, totalReps?: number) =>
      push({
        kind: c.kind,
        label: c.kind,
        targetType: c.targetType,
        targetValue: c.targetValue,
        targetPaceRange: c.targetPaceRange,
        restMode: c.kind === 'rest' ? (c.restMode ?? 'easy_jog') : undefined,
        repNumber,
        totalReps,
      });
    for (const item of plan.steps) {
      if (item.kind !== 'repeat') {
        pushLeaf(item);
        continue;
      }
      const reps = Math.max(1, Math.floor(item.repetitions));
      for (let r = 1; r <= reps; r++) {
        let children = item.steps;
        if (r === reps && item.skipLastRest) {
          let end = children.length;
          while (end > 0 && children[end - 1].kind === 'rest') end--;
          children = children.slice(0, end);
        }
        for (const c of children) pushLeaf(c, reps > 1 ? r : undefined, reps > 1 ? reps : undefined);
      }
    }
    return steps;
  }

  if (plan.warmup.enabled) {
    push({
      kind: 'warmup',
      label: 'Warm-up',
      targetType: plan.warmup.targetType,
      targetValue: plan.warmup.targetValue,
      targetPaceRange: plan.warmup.targetPaceRange,
    });
  }

  const reps = Math.max(1, Math.floor(plan.repetitions));
  for (let r = 1; r <= reps; r++) {
    push({
      kind: 'work',
      label: reps > 1 ? `Rep ${r} Fast` : 'Run',
      targetType: plan.work.targetType,
      targetValue: plan.work.targetValue,
      targetPaceRange: plan.work.targetPaceRange,
      repNumber: r,
      totalReps: reps,
    });
    if (plan.rest.enabled && r < reps) {
      push({
        kind: 'rest',
        label: `Rep ${r} Rest`,
        targetType: plan.rest.targetType,
        targetValue: plan.rest.targetValue,
        restMode: plan.rest.restMode,
        repNumber: r,
        totalReps: reps,
      });
    }
  }

  if (plan.cooldown.enabled) {
    push({
      kind: 'cooldown',
      label: 'Cool-down',
      targetType: plan.cooldown.targetType,
      targetValue: plan.cooldown.targetValue,
      targetPaceRange: plan.cooldown.targetPaceRange,
    });
  }
  return steps;
}

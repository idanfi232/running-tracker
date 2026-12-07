import type { WorkoutStep } from '../types/workout';
import type { RunEvent } from './workoutRunner';

function spokenPace(secPerKm: number): string {
  const t = Math.round(secPerKm);
  const m = Math.floor(t / 60);
  const s = t % 60;
  return `${m} ${m === 1 ? 'minute' : 'minutes'}${s ? ` ${s} ${s === 1 ? 'second' : 'seconds'}` : ''}`;
}

function spokenDistance(m: number): string {
  if (m >= 1000) {
    const km = Math.round((m / 1000) * 100) / 100;
    return `${km} ${km === 1 ? 'kilometer' : 'kilometers'}`;
  }
  return `${Math.round(m)} meters`;
}

function spokenDuration(totalSeconds: number): string {
  const s = Math.round(totalSeconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const parts: string[] = [];
  if (h) parts.push(`${h} ${h === 1 ? 'hour' : 'hours'}`);
  if (m) parts.push(`${m} ${m === 1 ? 'minute' : 'minutes'}`);
  if (sec || parts.length === 0) parts.push(`${sec} ${sec === 1 ? 'second' : 'seconds'}`);
  return parts.join(' ');
}

function targetPhrase(step: WorkoutStep): string {
  return step.targetType === 'distance'
    ? spokenDistance(step.targetValue)
    : spokenDuration(step.targetValue);
}

function startPhrase(step: WorkoutStep): string {
  const target = targetPhrase(step);
  switch (step.kind) {
    case 'warmup':
      return `Warm-up, ${target}.`;
    case 'cooldown':
      return `Cool-down, ${target}.`;
    case 'rest':
      return `Starting ${target} rest.`;
    case 'work':
      return step.totalReps && step.totalReps > 1
        ? `Rep ${step.repNumber} of ${step.totalReps}, ${target} fast.`
        : `${target}, go.`;
  }
}

/** Short spoken text for an event, or null if the event isn't announced. */
export function announcementFor(ev: RunEvent): string | null {
  switch (ev.type) {
    case 'step_change': {
      const done =
        ev.completed.kind === 'work'
          ? `Work interval ${ev.completed.repNumber ?? ''} completed.`
          : ev.completed.kind === 'rest'
            ? 'Rest completed.'
            : ev.completed.kind === 'warmup'
              ? 'Warm-up completed.'
              : 'Step completed.';
      return `${done.replace('  ', ' ')} ${startPhrase(ev.next)}`;
    }
    case 'distance_alert':
      return (
        `${spokenDistance(ev.distanceMeters)} completed. ` +
        `Last split pace: ${spokenPace(ev.lastPaceSecPerKm)}. ` +
        `Average pace: ${spokenPace(ev.avgPaceSecPerKm)}.`
      );
    case 'complete':
      return (
        `Workout complete. ${spokenDistance(ev.totalDistanceMeters)} in ` +
        `${spokenDuration(ev.totalDurationSeconds)}. Average pace: ${spokenPace(ev.avgPaceSecPerKm)}.`
      );
    case 'split':
      return null; // recorded only; voice uses distance_alert
  }
}

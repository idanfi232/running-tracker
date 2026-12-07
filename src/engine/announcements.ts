import type { WorkoutStep } from '../types/workout';
import type { Lang } from '../i18n/strings';
import type { RunEvent } from './workoutRunner';

// ---------------- English ----------------

function enPace(secPerKm: number): string {
  const t = Math.round(secPerKm);
  const m = Math.floor(t / 60);
  const s = t % 60;
  return `${m} ${m === 1 ? 'minute' : 'minutes'}${s ? ` ${s} ${s === 1 ? 'second' : 'seconds'}` : ''}`;
}
function enDistance(m: number): string {
  if (m >= 1000) {
    const km = Math.round((m / 1000) * 100) / 100;
    return `${km} ${km === 1 ? 'kilometer' : 'kilometers'}`;
  }
  return `${Math.round(m)} meters`;
}
function enDuration(totalSeconds: number): string {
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
function enTarget(step: WorkoutStep): string {
  return step.targetType === 'distance' ? enDistance(step.targetValue) : enDuration(step.targetValue);
}
function enStart(step: WorkoutStep): string {
  const target = enTarget(step);
  switch (step.kind) {
    case 'steady':
      return `Regular pace, ${target}.`;
    case 'warmup':
      return `Warm-up, ${target}.`;
    case 'cooldown':
      return `Cool-down, ${target}.`;
    case 'rest':
      return `Starting ${target} rest.`;
    case 'work':
      if (step.totalReps === undefined) return `Fast, ${target}.`; // custom step list
      return step.totalReps > 1
        ? `Rep ${step.repNumber} of ${step.totalReps}, ${target} fast.`
        : `${target}, go.`;
  }
}
function english(ev: RunEvent): string | null {
  switch (ev.type) {
    case 'step_change': {
      const done =
        ev.completed.kind === 'work'
          ? ev.completed.repNumber === undefined
            ? 'Fast section completed.'
            : `Work interval ${ev.completed.repNumber} completed.`
          : ev.completed.kind === 'steady'
            ? 'Regular section completed.'
            : ev.completed.kind === 'rest'
            ? 'Rest completed.'
            : ev.completed.kind === 'warmup'
              ? 'Warm-up completed.'
              : 'Step completed.';
      return `${done} ${enStart(ev.next)}`;
    }
    case 'distance_alert':
      return (
        `${enDistance(ev.distanceMeters)} completed. ` +
        `Last split pace: ${enPace(ev.lastPaceSecPerKm)}. ` +
        `Average pace: ${enPace(ev.avgPaceSecPerKm)}.`
      );
    case 'complete':
      return (
        `Workout complete. ${enDistance(ev.totalDistanceMeters)} in ` +
        `${enDuration(ev.totalDurationSeconds)}. Average pace: ${enPace(ev.avgPaceSecPerKm)}.`
      );
    case 'split':
      return null;
  }
}

// ---------------- Hebrew ----------------

function hePace(secPerKm: number): string {
  const t = Math.round(secPerKm);
  const m = Math.floor(t / 60);
  const s = t % 60;
  const min = m === 1 ? 'דקה' : `${m} דקות`;
  if (!s) return min;
  return `${min} ו${s === 1 ? 'שנייה' : `${s} שניות`}`;
}
function heDistance(m: number): string {
  if (m >= 1000) {
    const km = Math.round((m / 1000) * 100) / 100;
    return km === 1 ? 'קילומטר אחד' : `${km} קילומטרים`;
  }
  const r = Math.round(m);
  return r === 1 ? 'מטר אחד' : `${r} מטרים`;
}
function heDuration(totalSeconds: number): string {
  const s = Math.round(totalSeconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const parts: string[] = [];
  if (h) parts.push(h === 1 ? 'שעה' : `${h} שעות`);
  if (m) parts.push(m === 1 ? 'דקה' : `${m} דקות`);
  if (sec || parts.length === 0) parts.push(sec === 1 ? 'שנייה' : `${sec} שניות`);
  return parts.length > 1 ? `${parts.slice(0, -1).join(' ')} ו${parts[parts.length - 1]}` : parts[0];
}
function heTarget(step: WorkoutStep): string {
  return step.targetType === 'distance' ? heDistance(step.targetValue) : heDuration(step.targetValue);
}
function heStart(step: WorkoutStep): string {
  const target = heTarget(step);
  switch (step.kind) {
    case 'steady':
      return `קצב רגיל, ${target}.`;
    case 'warmup':
      return `חימום, ${target}.`;
    case 'cooldown':
      return `שחרור, ${target}.`;
    case 'rest':
      return `מנוחה, ${target}.`;
    case 'work':
      if (step.totalReps === undefined) return `מהר, ${target}.`; // custom step list
      return step.totalReps > 1
        ? `חזרה ${step.repNumber} מתוך ${step.totalReps}, ${target} מהר.`
        : `${target}, יאללה.`;
  }
}
function hebrew(ev: RunEvent): string | null {
  switch (ev.type) {
    case 'step_change': {
      const done =
        ev.completed.kind === 'work'
          ? ev.completed.repNumber === undefined
            ? 'הקטע המהיר הסתיים.'
            : `חזרה ${ev.completed.repNumber} הסתיימה.`
          : ev.completed.kind === 'steady'
            ? 'הקטע הרגיל הסתיים.'
            : ev.completed.kind === 'rest'
            ? 'המנוחה הסתיימה.'
            : ev.completed.kind === 'warmup'
              ? 'החימום הסתיים.'
              : 'השלב הסתיים.';
      return `${done} ${heStart(ev.next)}`;
    }
    case 'distance_alert':
      return (
        `${heDistance(ev.distanceMeters)} הושלמו. ` +
        `קצב הקטע האחרון: ${hePace(ev.lastPaceSecPerKm)}. ` +
        `קצב ממוצע: ${hePace(ev.avgPaceSecPerKm)}.`
      );
    case 'complete':
      return (
        `האימון הסתיים. ${heDistance(ev.totalDistanceMeters)} ב${heDuration(ev.totalDurationSeconds)}. ` +
        `קצב ממוצע: ${hePace(ev.avgPaceSecPerKm)}.`
      );
    case 'split':
      return null;
  }
}

/** Short spoken text for an event in the given language, or null if not announced. */
export function announcementFor(ev: RunEvent, lang: Lang = 'en'): string | null {
  return lang === 'he' ? hebrew(ev) : english(ev);
}

export const speechLocale = (lang: Lang) => (lang === 'he' ? 'he-IL' : 'en-US');

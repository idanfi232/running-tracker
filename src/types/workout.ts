export type WorkoutCategory = 'volume' | 'tempo' | 'intervals' | 'recovery' | 'race';
export type TargetType = 'distance' | 'duration';
/** 'steady' = regular-pace segment used in custom step lists. */
export type StepKind = 'warmup' | 'steady' | 'work' | 'rest' | 'cooldown';
export type RestMode = 'easy_jog' | 'walk' | 'stand';

export interface PaceRange {
  minSecPerKm: number;
  maxSecPerKm: number;
}

export interface StepConfig {
  enabled: boolean;
  targetType: TargetType;
  targetValue: number;
  targetPaceRange?: PaceRange;
  restMode?: RestMode;
}

/** One row in a custom (free-form) step list. */
export interface CustomStep {
  id: string;
  kind: StepKind;
  targetType: TargetType;
  targetValue: number;
  targetPaceRange?: PaceRange;
  restMode?: RestMode;
}

/** A group of steps repeated N times, e.g. 5 x (1 km fast + 100 m rest). */
export interface RepeatBlock {
  id: string;
  kind: 'repeat';
  repetitions: number;
  /** Drop trailing rest step(s) after the final repetition (default true). */
  skipLastRest: boolean;
  steps: CustomStep[];
}

export type PlanItem = CustomStep | RepeatBlock;

export interface WorkoutPlan {
  id: string;
  name: string;
  category: WorkoutCategory;
  notes?: string;
  alertIntervalMeters: number;
  warmup: StepConfig;
  work: Omit<StepConfig, 'enabled'>;
  rest: StepConfig;
  repetitions: number;
  cooldown: StepConfig;
  /** When present (non-empty) this ordered list is used instead of warmup/work/rest/cooldown. */
  steps?: PlanItem[];
  createdAt: string;
  updatedAt: string;
}

export interface GpsPoint {
  timestamp: number;
  lat: number;
  lng: number;
  altitude: number | null;
  accuracy: number;
  cumulativeDistanceMeters: number;
  stepIndex: number;
}

export interface KmSplit {
  kmNumber: number;
  distanceMeters: number;
  durationSeconds: number;
  avgPaceSecPerKm: number;
  elevationGainMeters: number;
  elevationLossMeters: number;
  primaryStepKind: StepKind;
}

export interface ExecutedStepSummary {
  stepIndex: number;
  kind: StepKind;
  repNumber?: number;
  totalReps?: number;
  label: string;
  targetType: TargetType;
  targetValue: number;
  actualDistanceMeters: number;
  actualDurationSeconds: number;
  avgPaceSecPerKm: number;
  elevationGainMeters: number;
}

export interface RunRecord {
  id: string;
  planId?: string;
  planName: string;
  category: WorkoutCategory;
  startedAt: string;
  finishedAt: string;
  totalDistanceMeters: number;
  totalDurationSeconds: number;
  avgPaceSecPerKm: number;
  elevationGainMeters: number;
  elevationLossMeters: number;
  kmSplits: KmSplit[];
  stepSummaries: ExecutedStepSummary[];
  trackPoints: GpsPoint[];
  /** True when recorded with the GPS simulator (never mixed up with real runs). */
  simulated?: boolean;
}

/** A flattened, executable step. */
export interface WorkoutStep {
  index: number;
  kind: StepKind;
  label: string;
  targetType: TargetType;
  targetValue: number;
  targetPaceRange?: PaceRange;
  restMode?: RestMode;
  repNumber?: number;
  totalReps?: number;
}

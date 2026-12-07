Technical Specification: GPS Running Tracker & Custom Interval Workout App

1. Project Overview

Build a mobile-first Progressive Web App (PWA) for outdoor GPS running with customizable structured workouts (warm-up, repeated work/rest intervals, cool-down), real-time voice/audio cues, live telemetry HUD, elevation tracking, and post-run split/interval analytics stored locally.

Target Stack & Architecture

Framework: React (TypeScript) + Vite

Styling: Tailwind CSS (mobile-first, high-contrast outdoor readability, dark mode default)

Storage: IndexedDB (via idb or Dexie.js) for offline-first persistence of workout plans, completed runs, GPS tracks, and split summaries

PWA: Web App Manifest + Service Worker for offline usability and home-screen installation

Browser APIs:

navigator.geolocation.watchPosition (high accuracy GPS tracking)

navigator.wakeLock (prevent screen sleep during active runs)

window.speechSynthesis + Web Audio API (beep cues + spoken alerts)

2. Core Features & Functional Requirements

2.1 Workout Plan Builder & Library

Users can create, edit, duplicate, categorize, and delete structured workout plans.

Plan Metadata

id: UUID

name: String (e.g., "1km Fast + 100m Rest x6", "Saturday Long Run")

category: Enum ("volume" | "tempo" | "intervals" | "recovery" | "race")

notes: Optional String

alertIntervalMeters: Number (default 1000 for every 1 km, configurable or 0 to disable distance-based lap alerts)

createdAt / updatedAt: ISO timestamps

Workout Structure (Sequential Steps)

A workout consists of 3 logical blocks:

Warm-up (Optional):

enabled: Boolean

targetType: "distance" | "duration"

targetValue: Number (meters if distance, seconds if duration)

targetPaceRange: Optional { minSecPerKm: number, maxSecPerKm: number }

Repeat Block (Required, 1..N repetitions):

repetitions: Integer (>= 1)

Work Segment:

targetType: "distance" | "duration"

targetValue: Number (e.g., 1000 meters or 240 seconds)

targetPaceRange: Optional { minSecPerKm: number, maxSecPerKm: number }

Rest Segment (Optional if repetitions == 1, or configurable):

enabled: Boolean

targetType: "distance" | "duration"

targetValue: Number (e.g., 100 meters or 30 seconds)

restMode: "easy_jog" | "walk" | "stand"

Cool-down (Optional):

enabled: Boolean

targetType: "distance" | "duration"

targetValue: Number (meters or seconds)

targetPaceRange: Optional { minSecPerKm: number, maxSecPerKm: number }

Pre-loaded Starter Templates

Seed the database on first launch with 3 default plans:

1km Intervals (Intervals): 1km Warm-up -> 5x (1km Fast + 100m Rest) -> 1km Cool-down

Time-Rest Intervals (Intervals): 1km Warm-up -> 6x (1km Fast + 30s Rest) -> 1km Cool-down

Steady Volume Run (Volume): 8km Continuous Run (1 repeat, no rest)

2.2 Active Run Engine & State Machine

At run start, flatten the workout plan into an ordered array of executable WorkoutStep items (e.g., [Warmup, Rep 1 Work, Rep 1 Rest, Rep 2 Work, Rep 2 Rest, ..., Cooldown]).

Step Tracking Logic

Track Total Run Metrics continuously: totalDistanceMeters, totalElapsedSeconds, elevationGainMeters, elevationLossMeters.

Track Current Step Metrics independently: stepDistanceMeters, stepElapsedSeconds.

Automatic Step Transition:

When currentStep.targetType === "distance" and stepDistanceMeters >= currentStep.targetValue:

Record completed step summary (exact distance, duration, average pace, elevation delta).

Carry over any fractional excess meters (stepDistanceMeters - currentStep.targetValue) into the next step so total distance remains exact.

Advance currentStepIndex and reset stepElapsedSeconds = 0.

When currentStep.targetType === "duration" and stepElapsedSeconds >= currentStep.targetValue:

Record completed step summary.

Advance currentStepIndex and reset stepDistanceMeters = 0, stepElapsedSeconds = 0.

Manual Step Skip: User can tap "Next Step" during a run to end the current step early and advance immediately.

Run Completion: When the final step finishes (or user taps "Finish Run"), transition to COMPLETED state, persist run data, and navigate to Post-Run Summary.

Free Run Mode: Allow starting a run without a structured plan (tracks distance, time, pace, elevation, and 1km splits).

2.3 Audio & Voice Alert System

Provide hands-free audio feedback using a short chime (Web Audio oscillator) followed by window.speechSynthesis (configurable language/voice, default English with toggle for silent/chime-only/voice+chime).

Trigger Events

Step Transition Alert: Fires immediately when moving to a new step.

Example: "Work interval 1 completed. Starting 100 meters rest."

Example: "Rest completed. Rep 2 of 5, 1 kilometer fast."

Kilometer / Custom Distance Split Alert: Fires every alertIntervalMeters (e.g., every 1,000m of total distance, or configurable per-step).

Announces: Distance reached, split pace for the last km/segment, and overall average pace.

Example: "3 kilometers completed. Last kilometer pace: 4 minutes 32 seconds. Average pace: 4 minutes 40 seconds."

Workout Complete Alert: Announces total distance, total time, and average pace.

Implementation Note: Ensure speech utterances queue properly without overlapping, and keep utterances concise so they do not overly interrupt background audio (podcasts/radio).

2.4 GPS Telemetry, Smoothing & Elevation Calculation

Mobile GPS signals contain jitter and altitude noise. Implement clean signal processing in a dedicated utility module (src/utils/geo.ts):

Position Filtering:

Ignore GPS updates where coords.accuracy > 25 meters (configurable threshold).

Calculate segment distance using the Haversine formula.

Ignore micro-jitter: if stationary or implied speed exceeds realistic running bounds (> 8.5 m/s / ~1:57 min/km), discard outlier jump.

Current Pace Smoothing:

Do NOT rely solely on raw coords.speed.

Compute currentPaceSecPerKm using a rolling window of the last 15–20 seconds (or last 50 meters) of valid GPS points, formatted as MM:SS /km.

Elevation & Gain Tracking:

Read coords.altitude (when non-null).

Apply a moving average filter over the last 5 valid altitude samples to smooth GPS vertical noise.

Apply a hysteresis threshold of 2.5 meters: only add to elevationGainMeters when smoothed altitude rises >= 2.5m above the last reference altitude (and similarly for elevationLossMeters).

Display a subtle badge noting "GPS Elevation" in the summary.

2.5 Live Run HUD (Screen Design)

Designed for one-handed glanceability in bright sunlight or low light:

Top Bar: Workout Name, Category Badge, GPS Signal Indicator (Good / Weak / Acquiring), Audio Mute Toggle.

Active Step Card (Prominent):

Step Type Label (e.g., WARM-UP, FAST, REST, COOL-DOWN) with color-coded accent (e.g., Amber for Warm-up, Emerald/Red for Fast, Blue for Rest).

Rep Counter badge (Rep 2 / 5).

Large Progress Bar + Remaining Distance/Time in current step (e.g., 0.42 km left or 00:18 left).

Current Step Pace (MM:SS /km).

Primary Metrics Grid (2x2 large typography):

Total Distance (km, 2 decimals)

Total Time (HH:MM:SS)

Current Pace (MM:SS /km)

Average Pace (MM:SS /km)

Secondary Metric Strip:

Elevation Gain (+XX m) & Current Altitude (XXX m)

Last Km Pace (MM:SS /km)

Bottom Controls:

Pause / Resume button

Skip Step button

Finish button (requires slide or 2-tap confirmation to prevent accidental stops)

2.6 Post-Run Summary & History

Upon finishing a run, save a complete RunRecord to IndexedDB and display the summary screen:

Summary Sections

Header & Overview Cards:

Run Date/Time, Workout Name, Category Badge

Total Distance, Total Duration, Overall Average Pace, Best Pace, Total Elevation Gain (+m) / Loss (-m)

Kilometer Splits Table (Splits per Km):

Automatically recorded every 1,000m (plus final partial km).

Columns: Km #, Split Pace (MM:SS/km), Split Time, Cumulative Time, Elevation (+/- m), Dominant Step Type.

Visual horizontal pace bar per km to quickly spot fast vs. slow kilometers.

Workout Step Breakdown (Intervals & Phases):

Table listing every executed step (Warm-up, Rep 1 Fast, Rep 1 Rest, ..., Cool-down) with actual distance, duration, average pace, and elevation change.

GPS Route Map (Optional / Nice-to-Have):

Render route polyline on a lightweight Leaflet / OpenStreetMap view (or SVG path fallback when offline) color-coded by step type or pace.

Run History & Filtering:

List all past runs filterable by Category (All, Volume, Tempo, Intervals, Recovery, Race) and Workout Plan.

Allow comparing key metrics across runs of the same plan.

3. Data Models (TypeScript Interfaces)

export type WorkoutCategory = 'volume' | 'tempo' | 'intervals' | 'recovery' | 'race';
export type TargetType = 'distance' | 'duration';
export type StepKind = 'warmup' | 'work' | 'rest' | 'cooldown';

export interface PaceRange {
  minSecPerKm: number; // faster bound, e.g., 240 (4:00/km)
  maxSecPerKm: number; // slower bound, e.g., 270 (4:30/km)
}

export interface StepConfig {
  enabled: boolean;
  targetType: TargetType;
  targetValue: number; // meters if 'distance', seconds if 'duration'
  targetPaceRange?: PaceRange;
  restMode?: 'easy_jog' | 'walk' | 'stand';
}

export interface WorkoutPlan {
  id: string;
  name: string;
  category: WorkoutCategory;
  notes?: string;
  alertIntervalMeters: number; // e.g., 1000
  warmup: StepConfig;
  work: Omit<StepConfig, 'enabled'>;
  rest: StepConfig;
  repetitions: number;
  cooldown: StepConfig;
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
  distanceMeters: number; // 1000 for full km, <1000 for final partial km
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
}


4. Suggested Folder Structure

src/
├── components/
│   ├── layout/          # BottomNav, Header, WakeLockManager
│   ├── plan/            # PlanCard, PlanForm, StepEditor
│   ├── run/             # LiveHud, ActiveStepBanner, RunControls, GpsSimulator
│   └── summary/         # RunSummaryView, KmSplitsTable, StepBreakdownTable, RouteMap
├── db/
│   ├── database.ts      # IndexedDB setup & CRUD helpers
│   └── seedPlans.ts     # Default starter workout plans
├── engine/
│   ├── workoutRunner.ts # State machine for steps, reps, km splits, and transitions
│   └── audioAlerts.ts   # Web Audio chimes + SpeechSynthesis queue
├── hooks/
│   ├── useGeolocation.ts
│   ├── useWakeLock.ts
│   └── useRunSession.ts
├── pages/
│   ├── PlansPage.tsx
│   ├── ActiveRunPage.tsx
│   ├── HistoryPage.tsx
│   └── RunDetailPage.tsx
├── types/
│   └── workout.ts
└── utils/
    ├── geo.ts           # Haversine, accuracy filter, pace smoothing, elevation smoothing
    └── formatters.ts    # MM:SS pace formatting, distance, duration


5. Developer Testing & Simulation Mode

Include a GPS Mock / Run Simulator toggle accessible from the Active Run screen (or Settings) so the workout state machine, step transitions (e.g., 1km work -> 100m rest -> next rep), voice alerts, elevation gain, and km split persistence can be tested indoors at 1x, 5x, or 20x speed without walking outside.

6. Acceptance Criteria

User can create a plan with name, category, warm-up distance/time, N repetitions of work (e.g., 1km) + rest (e.g., 100m or 30s), and cool-down.

During a run, finishing a step automatically resets the step counter, triggers a clear voice/chime alert, and starts the next step (e.g., rest -> next work rep).

Live HUD displays total distance, total time, smoothed current pace, overall average pace, active step progress, and cumulative elevation gain.

Audio alerts trigger at every 1km (or configured interval) and on every step change.

After finishing, the run is saved to IndexedDB and displays accurate per-km average paces, per-step paces, and elevation metrics in the History/Summary views.
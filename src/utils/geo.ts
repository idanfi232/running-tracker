export interface RawPosition {
  timestamp: number; // ms epoch
  lat: number;
  lng: number;
  altitude: number | null;
  accuracy: number; // meters
}

const EARTH_RADIUS_M = 6371008.8;
const toRad = (d: number) => (d * Math.PI) / 180;

export function haversineMeters(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

// ---------- Position filtering ----------

export interface GpsFilterConfig {
  maxAccuracyMeters: number; // discard fixes worse than this
  maxSpeedMps: number; // discard implied speeds above this
  minSegmentMeters: number; // ignore stationary micro-jitter below this
  reanchorAfterOutliers: number; // accept a new anchor after N consecutive outliers
}

export const DEFAULT_GPS_FILTER: GpsFilterConfig = {
  maxAccuracyMeters: 25,
  maxSpeedMps: 8.5,
  minSegmentMeters: 1,
  reanchorAfterOutliers: 5,
};

export type FilterResult =
  | { accepted: true; deltaMeters: number }
  | { accepted: false; reason: 'accuracy' | 'outlier' | 'jitter' | 'time' };

export class GpsFilter {
  private last: RawPosition | null = null;
  private consecutiveOutliers = 0;

  constructor(private cfg: GpsFilterConfig = DEFAULT_GPS_FILTER) {}

  /** Forget the previous fix (e.g. after a pause) so the gap isn't counted. */
  reset(): void {
    this.last = null;
    this.consecutiveOutliers = 0;
  }

  process(p: RawPosition): FilterResult {
    if (p.accuracy > this.cfg.maxAccuracyMeters) return { accepted: false, reason: 'accuracy' };
    if (!this.last) {
      this.last = p;
      return { accepted: true, deltaMeters: 0 };
    }
    const dt = (p.timestamp - this.last.timestamp) / 1000;
    if (dt <= 0) return { accepted: false, reason: 'time' };
    const d = haversineMeters(this.last, p);
    if (d / dt > this.cfg.maxSpeedMps) {
      this.consecutiveOutliers++;
      if (this.consecutiveOutliers >= this.cfg.reanchorAfterOutliers) {
        // GPS really did jump and stayed: re-anchor without counting distance.
        this.last = p;
        this.consecutiveOutliers = 0;
      }
      return { accepted: false, reason: 'outlier' };
    }
    this.consecutiveOutliers = 0;
    if (d < this.cfg.minSegmentMeters) return { accepted: false, reason: 'jitter' };
    this.last = p;
    return { accepted: true, deltaMeters: d };
  }
}

// ---------- Pace smoothing ----------

/** Rolling-window pace from cumulative distance samples (not raw coords.speed). */
export class PaceSmoother {
  private samples: { t: number; d: number }[] = [];

  constructor(
    private windowMs = 20000,
    private minWindowMeters = 5,
  ) {}

  reset(): void {
    this.samples = [];
  }

  add(timestamp: number, cumulativeDistanceMeters: number): void {
    this.samples.push({ t: timestamp, d: cumulativeDistanceMeters });
    const cutoff = timestamp - this.windowMs * 3;
    while (this.samples.length > 2 && this.samples[0].t < cutoff) this.samples.shift();
  }

  /** Seconds per km, or null when stationary / not enough data. */
  paceSecPerKm(now?: number): number | null {
    if (this.samples.length < 2) return null;
    const lastS = this.samples[this.samples.length - 1];
    const t1 = now ?? lastS.t;
    const from = t1 - this.windowMs;
    let first = lastS;
    for (const s of this.samples) {
      if (s.t >= from) {
        first = s;
        break;
      }
    }
    const dist = lastS.d - first.d;
    const secs = (lastS.t - first.t) / 1000;
    if (dist < this.minWindowMeters || secs <= 0) return null;
    return (secs / dist) * 1000;
  }
}

// ---------- Elevation ----------

export class ElevationTracker {
  private buf: number[] = [];
  private ref: number | null = null;
  private smoothed: number | null = null;

  constructor(
    private windowSize = 5,
    private hysteresisMeters = 2.5,
  ) {}

  get currentAltitude(): number | null {
    return this.smoothed;
  }

  update(altitude: number | null): { gain: number; loss: number } {
    if (altitude === null || !Number.isFinite(altitude)) return { gain: 0, loss: 0 };
    this.buf.push(altitude);
    if (this.buf.length > this.windowSize) this.buf.shift();
    this.smoothed = this.buf.reduce((a, b) => a + b, 0) / this.buf.length;
    if (this.ref === null) {
      this.ref = this.smoothed;
      return { gain: 0, loss: 0 };
    }
    const diff = this.smoothed - this.ref;
    if (diff >= this.hysteresisMeters) {
      this.ref = this.smoothed;
      return { gain: diff, loss: 0 };
    }
    if (diff <= -this.hysteresisMeters) {
      this.ref = this.smoothed;
      return { gain: 0, loss: -diff };
    }
    return { gain: 0, loss: 0 };
  }
}

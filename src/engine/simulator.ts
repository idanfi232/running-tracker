import type { RawPosition } from '../utils/geo';

export interface SimOptions {
  startLat?: number;
  startLng?: number;
  startAltitude?: number;
  /** meters per second ground speed at a given elapsed second (default 3.5 m/s ≈ 4:46/km) */
  speedAt?: (tSec: number) => number;
  /** altitude in meters at a given distance */
  altitudeAt?: (distanceMeters: number) => number;
  accuracy?: number;
}

/**
 * Deterministic fake GPS source: runs due north in a straight line, 1 fix/sec.
 * Used by the in-app simulator (1x/5x/20x) and by tests.
 */
export class GpsSimulator {
  private t = 0;
  private dist = 0;
  constructor(
    private startMs: number,
    private opts: SimOptions = {},
  ) {}

  /** Produce the next 1-second fix. */
  next(): RawPosition {
    const speed = (this.opts.speedAt ?? (() => 3.5))(this.t);
    this.t += 1;
    this.dist += speed;
    const lat0 = this.opts.startLat ?? 32.0853;
    const lng0 = this.opts.startLng ?? 34.7818;
    const alt = this.opts.altitudeAt
      ? this.opts.altitudeAt(this.dist)
      : (this.opts.startAltitude ?? 20);
    return {
      timestamp: this.startMs + this.t * 1000,
      lat: lat0 + this.dist / 111_195,
      lng: lng0,
      altitude: alt,
      accuracy: this.opts.accuracy ?? 5,
    };
  }
}

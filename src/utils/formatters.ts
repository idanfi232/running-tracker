/** 272 -> "4:32". Returns "--:--" for null / invalid / absurd values. */
export function formatPace(secPerKm: number | null | undefined): string {
  if (secPerKm == null || !Number.isFinite(secPerKm) || secPerKm <= 0 || secPerKm > 3599) {
    return '--:--';
  }
  const total = Math.round(secPerKm);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

/** 3725 -> "1:02:05"; 125 -> "00:02:05" style is avoided: always H:MM:SS for HUD. */
export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

/** Short form for step remaining time: "00:18" or "1:05:00". */
export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.ceil(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(sec).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function formatKm(meters: number, decimals = 2): string {
  return (meters / 1000).toFixed(decimals);
}

export function formatMeters(meters: number, km = 'km', m = 'm'): string {
  return meters >= 1000 ? `${(meters / 1000).toFixed(2)} ${km}` : `${Math.round(meters)} ${m}`;
}

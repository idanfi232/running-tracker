import { useCallback, useEffect, useRef, useState } from 'react';
import { WorkoutRunner, type RunEvent, type RunSnapshot } from '../engine/workoutRunner';
import { GpsSimulator } from '../engine/simulator';
import { announcementFor } from '../engine/announcements';
import { audio } from '../engine/audioAlerts';
import type { RunRecord, WorkoutPlan } from '../types/workout';
import { useI18n } from '../i18n';

export type RunMode = 'gps' | 'sim';

interface Options {
  plan: WorkoutPlan | null;
  mode: RunMode;
  simSpeed: number; // 1 | 5 | 20
  onFinished: (record: RunRecord) => void;
}

export function useRunSession({ plan, mode, simSpeed, onFinished }: Options) {
  const { lang } = useI18n();
  const langRef = useRef(lang);
  langRef.current = lang;
  const [runner] = useState(() => new WorkoutRunner({ plan }));
  const [snap, setSnap] = useState<RunSnapshot>(() => runner.snapshot());
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [lastAnnouncement, setLastAnnouncement] = useState<string | null>(null);

  const virtualNow = useRef(Date.now());
  const speedRef = useRef(simSpeed);
  const finishedRef = useRef(false);
  const onFinishedRef = useRef(onFinished);
  speedRef.current = simSpeed;
  onFinishedRef.current = onFinished;

  const now = useCallback(() => (mode === 'sim' ? virtualNow.current : Date.now()), [mode]);

  const handle = useCallback(
    (events: RunEvent[]) => {
      for (const ev of events) {
        const text = announcementFor(ev, langRef.current);
        if (text) {
          audio.announce(text, langRef.current);
          setLastAnnouncement(text);
        }
      }
      const s = runner.snapshot();
      setSnap(s);
      if (s.state === 'completed' && !finishedRef.current) {
        finishedRef.current = true;
        onFinishedRef.current(runner.buildRecord());
      }
    },
    [runner],
  );

  useEffect(() => {
    const startReal = Date.now();
    virtualNow.current = startReal;
    runner.start(startReal);

    let timer: number;
    let watchId: number | null = null;

    if (mode === 'sim') {
      const sim = new GpsSimulator(startReal - 1000, {
        speedAt: (t) => {
          const kind = runner.currentStep?.kind;
          const base = kind === 'work' ? 4.6 : kind === 'rest' ? 2.4 : 3.6;
          return base + 0.25 * Math.sin(t / 7);
        },
        altitudeAt: (d) => 30 + 12 * Math.sin(d / 500),
      });
      let nextFix = startReal;
      timer = window.setInterval(() => {
        if (runner.snapshot().state !== 'running') return;
        virtualNow.current += 250 * speedRef.current;
        const events: RunEvent[] = [];
        while (nextFix <= virtualNow.current && runner.snapshot().state === 'running') {
          events.push(...runner.onPosition(sim.next()));
          nextFix += 1000;
        }
        events.push(...runner.tick(virtualNow.current));
        handle(events);
      }, 250);
    } else {
      if (!('geolocation' in navigator)) {
        setGpsError('Geolocation is not supported on this device.');
      } else {
        watchId = navigator.geolocation.watchPosition(
          (pos) => {
            setGpsError(null);
            handle(
              runner.onPosition({
                timestamp: pos.timestamp,
                lat: pos.coords.latitude,
                lng: pos.coords.longitude,
                altitude: pos.coords.altitude,
                accuracy: pos.coords.accuracy,
              }),
            );
          },
          (err) => setGpsError(err.message || 'GPS error'),
          { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 },
        );
      }
      timer = window.setInterval(() => handle(runner.tick(Date.now())), 500);
    }

    return () => {
      window.clearInterval(timer);
      if (watchId !== null) navigator.geolocation.clearWatch(watchId);
      audio.cancelSpeech();
    };
  }, [runner, mode, handle]);

  return {
    snap,
    gpsError,
    lastAnnouncement,
    pause: () => handle(runner.pause(now())),
    resume: () => {
      runner.resume(now());
      handle([]);
    },
    skip: () => handle(runner.skipStep(now())),
    finish: () => handle(runner.finish(now())),
    /** Live GPS track so far (for the live map). */
    getTrack: () => runner.trackPoints,
  };
}

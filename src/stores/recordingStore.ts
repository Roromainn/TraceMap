import { create } from 'zustand';
import { watchPosition } from '../services/gpsTracking';
import type { ActivityType, TrackPoint } from '../utils/activity';
import { calculateDistance } from '../utils/geo';

export interface RecordingSession {
  type: ActivityType;
  startTime: Date;
  points: TrackPoint[];
  totalDistance: number;
  totalElevation: number;
}

interface RecordingState {
  status: 'idle' | 'tracking' | 'paused' | 'completed';
  session: RecordingSession | null;
  elapsedSeconds: number;
  startRecording: (type: ActivityType) => Promise<void>;
  pauseRecording: () => void;
  resumeRecording: () => void;
  stopRecording: () => void;
  cancelRecording: () => void;
}

/** En dessous, le déplacement entre deux mesures est du bruit GPS. */
const MIN_STEP_M = 2;

function withPoint(session: RecordingSession, point: TrackPoint): RecordingSession {
  const last = session.points[session.points.length - 1];
  if (!last) return { ...session, points: [point] };
  const step = calculateDistance(last.lat, last.lng, point.lat, point.lng);
  if (step < MIN_STEP_M) return session;
  return {
    ...session,
    points: [...session.points, point],
    totalDistance: session.totalDistance + step,
    totalElevation: session.totalElevation + Math.max(0, point.altitude_m - last.altitude_m),
  };
}

export const useRecordingStore = create<RecordingState>((set, get) => {
  let stopWatching: (() => void) | null = null;
  let timer: ReturnType<typeof setInterval> | null = null;
  let starting = false;
  // La durée se lit sur l'horloge : écran éteint, les minuteurs JavaScript ne tournent plus.
  let bankedMs = 0;
  let resumedAt = 0;
  // Ce qui a été parcouru pendant une pause ne compte pas.
  let justResumed = false;

  const elapsed = () => Math.round((bankedMs + Date.now() - resumedAt) / 1000);
  const stopTimer = () => {
    if (!timer) return;
    set({ elapsedSeconds: elapsed() });
    bankedMs += Date.now() - resumedAt;
    clearInterval(timer);
    timer = null;
  };
  const startTimer = () => {
    resumedAt = Date.now();
    timer = setInterval(() => set({ elapsedSeconds: elapsed() }), 1000);
  };
  const release = () => {
    stopTimer();
    stopWatching?.();
    stopWatching = null;
  };

  return {
    status: 'idle',
    session: null,
    elapsedSeconds: 0,

    startRecording: async (type) => {
      if (starting || stopWatching) throw new Error('Session already active');
      starting = true;
      try {
        stopWatching = await watchPosition((point) => {
          const { status, session } = get();
          if (status !== 'tracking' || !session) return;
          set({ session: justResumed ? { ...session, points: [...session.points, point] } : withPoint(session, point) });
          justResumed = false;
        });
      } finally {
        starting = false;
      }
      bankedMs = 0;
      justResumed = false;
      set({
        status: 'tracking',
        elapsedSeconds: 0,
        session: { type, startTime: new Date(), points: [], totalDistance: 0, totalElevation: 0 },
      });
      startTimer();
    },

    pauseRecording: () => {
      if (get().status !== 'tracking') return;
      stopTimer();
      set({ status: 'paused' });
    },

    resumeRecording: () => {
      if (get().status !== 'paused') return;
      startTimer();
      justResumed = true;
      set({ status: 'tracking' });
    },

    stopRecording: () => {
      if (!get().session) throw new Error('No active session');
      release();
      set({ status: 'completed' });
    },

    cancelRecording: () => {
      release();
      set({ status: 'idle', session: null, elapsedSeconds: 0 });
    },
  };
});

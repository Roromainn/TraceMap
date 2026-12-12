import { useMapStore } from '../stores/mapStore';
import { useRecordingStore } from '../stores/recordingStore';
import { useSessionStore } from '../stores/sessionStore';
import { useSettingsStore } from '../stores/settingsStore';
import * as activities from '../services/activities';
import { gpsTrackingService } from '../services/gpsTracking';
import { supabase } from './helpers/supabaseMock';
import { parsedActivity } from './helpers/fixtures';

jest.mock('../services/activities');
jest.mock('../services/gpsTracking', () => ({
  gpsTrackingService: {
    startSession: jest.fn(),
    getSession: jest.fn(),
    pause: jest.fn(),
    resume: jest.fn(),
    stop: jest.fn(),
    cancel: jest.fn(),
  },
}));

const api = activities as jest.Mocked<typeof activities>;
const gps = gpsTrackingService as jest.Mocked<typeof gpsTrackingService>;
const user = { id: 'u1' } as any;

describe('mapStore', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useMapStore.setState({ activities: [], selectedActivityId: null, isLoading: false });
    api.getCurrentUser.mockResolvedValue(user);
  });

  it('updates viewport, selection and date range', () => {
    const state = useMapStore.getState();
    state.setViewport({ zoom: 3 });
    state.setSelectedActivity('a1');
    const range = { start: new Date(0), end: new Date(1) };
    state.setDateRange(range);
    expect(useMapStore.getState()).toMatchObject({ selectedActivityId: 'a1', dateRange: range });
    expect(useMapStore.getState().viewport.zoom).toBe(3);
  });

  it('saves an imported activity and swaps in the database id', async () => {
    api.createActivityFromGPX.mockResolvedValue('db1');
    useMapStore.setState({ activities: [{ id: 'old' } as any] });
    await expect(useMapStore.getState().addActivity(parsedActivity(), 'Matin')).resolves.toBe('db1');
    expect(useMapStore.getState().getActivityById('db1')).toMatchObject({ title: 'Matin', isSaved: true });
    expect(useMapStore.getState().activities).toHaveLength(2);
  });

  it('removes the activity when saving fails', async () => {
    api.createActivityFromGPX.mockRejectedValue(new Error('denied'));
    await expect(useMapStore.getState().addActivity(parsedActivity(), 'x')).rejects.toThrow('denied');
    expect(useMapStore.getState().activities).toEqual([]);
  });

  it('keeps the activity locally without a user', async () => {
    api.getCurrentUser.mockResolvedValue(null);
    const id = await useMapStore.getState().addActivity(parsedActivity(), 'x');
    expect(id).toMatch(/^local-/);
    expect(api.createActivityFromGPX).not.toHaveBeenCalled();
  });

  it('loads and reshapes stored activities', async () => {
    const row = {
      id: 'a1',
      started_at: '2026-06-15T10:00:00Z',
      distance_m: 1000,
      elevation_m: null,
      activity_points: [{ lat: 45, lng: 4, altitude_m: 1, timestamp: '2026-06-15T10:00:00Z' }],
    };
    api.getActivities.mockResolvedValue([row, { ...row, id: 'a2', activity_points: undefined }]);
    await useMapStore.getState().refresh();
    const [first, second] = useMapStore.getState().activities;
    expect(first.stats.elevation_m).toBe(0);
    expect(first.trace.coordinates).toEqual([[4, 45, 1]]);
    expect(second.points).toEqual([]);
  });

  it('empties the list without a user or on error', async () => {
    useMapStore.setState({ activities: [{ id: 'a' } as any] });
    api.getCurrentUser.mockResolvedValueOnce(null);
    await useMapStore.getState().loadActivities();
    expect(useMapStore.getState().activities).toEqual([]);
    api.getActivities.mockRejectedValue(new Error('offline'));
    await useMapStore.getState().loadActivities();
    expect(useMapStore.getState()).toMatchObject({ activities: [], isLoading: false });
  });

  it('adds up the distance of the current month only', () => {
    const at = (date: Date) => ({ stats: { started_at: date, distance_m: 2500 } });
    useMapStore.setState({ activities: [at(new Date()), at(new Date(2000, 0, 1))] as any });
    expect(useMapStore.getState().getMonthlyDistance()).toBe(2.5);
  });
});

describe('recordingStore', () => {
  const session = { points: [], totalDistance: 0 } as any;

  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    gps.getSession.mockReturnValue(session);
    gps.stop.mockResolvedValue(session);
    useRecordingStore.getState().cancelRecording();
  });
  afterEach(() => {
    useRecordingStore.getState().cancelRecording();
    jest.useRealTimers();
  });

  it('counts the seconds while recording, pauses and resumes', async () => {
    const state = () => useRecordingStore.getState();
    await state().startRecording('run');
    jest.advanceTimersByTime(3000);
    expect(state()).toMatchObject({ status: 'tracking', activityType: 'run', elapsedSeconds: 3 });
    expect(state().session).not.toBe(session); // copie, pour que l'écran se rafraîchisse
    state().pauseRecording();
    jest.advanceTimersByTime(5000);
    expect(state()).toMatchObject({ status: 'paused', elapsedSeconds: 3 });
    state().resumeRecording();
    jest.advanceTimersByTime(2000);
    expect(state().elapsedSeconds).toBe(5);
  });

  it('stops, resets and cancels', async () => {
    await useRecordingStore.getState().startRecording('ride');
    await expect(useRecordingStore.getState().stopRecording()).resolves.toBe(session);
    expect(useRecordingStore.getState().status).toBe('completed');
    useRecordingStore.setState({ elapsedSeconds: 9 });
    useRecordingStore.getState().resetTimer();
    expect(useRecordingStore.getState().elapsedSeconds).toBe(0);
    useRecordingStore.getState().cancelRecording();
    expect(useRecordingStore.getState()).toMatchObject({ status: 'idle', session: null });
  });

  it('reports a start failure', async () => {
    gps.startSession.mockRejectedValueOnce(new Error('denied'));
    await expect(useRecordingStore.getState().startRecording('run')).rejects.toThrow('denied');
  });

  it('has no session copy when the GPS has none', async () => {
    gps.getSession.mockReturnValue(null);
    await useRecordingStore.getState().startRecording('run');
    expect(useRecordingStore.getState().session).toBeNull();
  });
});

describe('sessionStore', () => {
  const auth = supabase.auth;
  const data = { user, session: { token: 't' } };

  beforeEach(() => useSessionStore.getState().setSession({ user: null, session: null }));

  it('signs in and out', async () => {
    auth.signInWithPassword.mockResolvedValue({ data, error: null });
    auth.signOut.mockResolvedValue({ error: null });
    await useSessionStore.getState().signIn('a@b.test', 'x');
    expect(useSessionStore.getState().user).toBe(user);
    await useSessionStore.getState().signOut();
    expect(useSessionStore.getState().user).toBeNull();
  });

  it('stays signed out until the e-mail is confirmed', async () => {
    auth.signUp.mockResolvedValueOnce({ data: { user, session: null }, error: null });
    await useSessionStore.getState().signUp('a@b.test', 'x');
    expect(useSessionStore.getState().user).toBeNull();
    auth.signUp.mockResolvedValueOnce({ data, error: null });
    await useSessionStore.getState().signUp('a@b.test', 'x');
    expect(useSessionStore.getState().user).toBe(user);
  });

  it.each([
    ['signInWithPassword', () => useSessionStore.getState().signIn('a', 'b')],
    ['signUp', () => useSessionStore.getState().signUp('a', 'b')],
    ['signOut', () => useSessionStore.getState().signOut()],
  ] as const)('forwards the error of %s', async (method, run) => {
    auth[method].mockResolvedValueOnce({ data: {}, error: new Error('refused') });
    await expect(run()).rejects.toThrow('refused');
  });
});

describe('settingsStore', () => {
  it('remembers the speed unit', async () => {
    useSettingsStore.getState().setSpeedUnit('mph');
    expect(useSettingsStore.getState().speedUnit).toBe('mph');
    await useSettingsStore.persist.rehydrate();
    expect(useSettingsStore.getState().speedUnit).toBe('mph');
  });
});

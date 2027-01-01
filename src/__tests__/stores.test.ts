import { useMapStore } from '../stores/mapStore';
import { useRecordingStore } from '../stores/recordingStore';
import { useSessionStore } from '../stores/sessionStore';
import { useSettingsStore } from '../stores/settingsStore';
import * as activities from '../services/activities';
import { watchPosition } from '../services/gpsTracking';
import { supabase } from './helpers/supabaseMock';
import { parsedActivity } from './helpers/fixtures';

jest.mock('../services/activities');
jest.mock('../services/gpsTracking');

const api = activities as jest.Mocked<typeof activities>;
const gps = watchPosition as jest.MockedFunction<typeof watchPosition>;
const user = { id: 'u1' } as any;

describe('mapStore', () => {
  const summary = (id: string, date: Date) =>
    ({ id, title: id, preview: [], stats: { ...parsedActivity().stats, started_at: date, distance_m: 2500 } });

  beforeEach(() => {
    jest.clearAllMocks();
    useMapStore.setState({ activities: [] });
  });

  it('adds a saved activity at its place in the list', async () => {
    useMapStore.setState({ activities: [summary('new', new Date(2026, 5, 2)), summary('old', new Date(2026, 4, 1))] });
    api.saveActivity.mockResolvedValue(summary('mid', new Date(2026, 5, 1)));
    await useMapStore.getState().addActivity(parsedActivity(), 'mid', 'gpx_import');
    expect(useMapStore.getState().activities.map((a) => a.id)).toEqual(['new', 'mid', 'old']);
  });

  it('adds nothing when saving fails', async () => {
    api.saveActivity.mockRejectedValue(new Error('denied'));
    await expect(useMapStore.getState().addActivity(parsedActivity(), 'x', 'gpx_import')).rejects.toThrow('denied');
    expect(useMapStore.getState().activities).toEqual([]);
  });

  it('loads the activities, and keeps the list on error', async () => {
    api.listActivities.mockResolvedValueOnce([summary('a1', new Date())]);
    await useMapStore.getState().loadActivities();
    expect(useMapStore.getState().activities).toHaveLength(1);
    api.listActivities.mockRejectedValueOnce(new Error('offline'));
    await expect(useMapStore.getState().loadActivities()).resolves.toBe(false);
    expect(useMapStore.getState().activities).toHaveLength(1);
  });

  it('ignores a load that was overtaken by a newer one', async () => {
    let finishFirst!: (value: any[]) => void;
    api.listActivities
      .mockReturnValueOnce(new Promise((resolve) => { finishFirst = resolve; }))
      .mockResolvedValueOnce([summary('b', new Date())]);
    const first = useMapStore.getState().loadActivities();
    await useMapStore.getState().loadActivities();
    finishFirst([]);
    await first;
    expect(useMapStore.getState().activities.map((a) => a.id)).toEqual(['b']);
  });

  it('edits and removes an activity once the database agrees', async () => {
    useMapStore.setState({ activities: [summary('a', new Date()), summary('b', new Date())] });
    await useMapStore.getState().editActivity('a', { title: 'Soir', type: 'ride' });
    expect(useMapStore.getState().activities[0]).toMatchObject({ title: 'Soir', stats: { type: 'ride' } });
    await useMapStore.getState().removeActivity('a');
    expect(useMapStore.getState().activities.map((a) => a.id)).toEqual(['b']);
    api.deleteActivity.mockRejectedValueOnce(new Error('denied'));
    await expect(useMapStore.getState().removeActivity('b')).rejects.toThrow('denied');
    expect(useMapStore.getState().activities).toHaveLength(1);
  });

  it('remembers the date filter', () => {
    useMapStore.getState().setDateFilter({ preset: '7d' });
    expect(useMapStore.getState().dateFilter).toEqual({ preset: '7d' });
    useMapStore.getState().setDateFilter({ preset: 'all' });
  });

  it('adds up the distance of the current month only', () => {
    useMapStore.setState({ activities: [summary('a', new Date()), summary('b', new Date(2000, 0, 1))] });
    expect(useMapStore.getState().getMonthlyDistance()).toBe(2.5);
  });
});

describe('recordingStore', () => {
  const state = () => useRecordingStore.getState();
  const stopWatching = jest.fn();
  let emit: (lat: number, altitude?: number) => void;

  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    gps.mockImplementation(async (onPoint) => {
      emit = (lat, altitude_m = 0) =>
        onPoint({ lat, lng: 4, altitude_m, speed_ms: 3, heart_rate: null, timestamp: new Date() });
      return stopWatching;
    });
  });
  afterEach(() => {
    state().cancelRecording();
    jest.useRealTimers();
  });

  it('accumulates distance and climb, ignoring GPS noise', async () => {
    await state().startRecording('run');
    emit(45, 100);
    emit(45.000001, 100); // 0,1 m : bruit
    emit(45.001, 110);
    emit(45.002, 90);
    expect(state().session!.points).toHaveLength(3);
    expect(state().session!.totalDistance).toBeCloseTo(222, 0);
    expect(state().session!.totalElevation).toBe(10);
  });

  it('counts neither time nor points while paused', async () => {
    await state().startRecording('run');
    jest.advanceTimersByTime(3000);
    state().pauseRecording();
    state().pauseRecording();
    emit(45);
    jest.advanceTimersByTime(5000);
    expect(state()).toMatchObject({ status: 'paused', elapsedSeconds: 3 });
    expect(state().session!.points).toHaveLength(0);
    state().resumeRecording();
    state().resumeRecording();
    emit(45);
    jest.advanceTimersByTime(2000);
    expect(state()).toMatchObject({ status: 'tracking', elapsedSeconds: 5 });
    expect(state().session!.points).toHaveLength(1);
  });

  it('reads the duration from the clock, even when timers were frozen', async () => {
    await state().startRecording('run');
    jest.setSystemTime(Date.now() + 60_000); // écran éteint : aucun tic
    state().stopRecording();
    expect(state().elapsedSeconds).toBe(60);
  });

  it('keeps the session on stop and releases the GPS', async () => {
    await state().startRecording('hike');
    await expect(state().startRecording('hike')).rejects.toThrow('already active');
    state().stopRecording();
    jest.advanceTimersByTime(5000);
    expect(stopWatching).toHaveBeenCalledTimes(1);
    expect(state()).toMatchObject({ status: 'completed', elapsedSeconds: 0, session: { type: 'hike' } });
  });

  it('drops everything on cancel', async () => {
    await state().startRecording('ride');
    state().cancelRecording();
    emit(45);
    expect(stopWatching).toHaveBeenCalled();
    expect(state()).toMatchObject({ status: 'idle', session: null });
    expect(() => state().stopRecording()).toThrow('No active session');
  });

  it('stays idle when the GPS cannot start', async () => {
    gps.mockRejectedValueOnce(new Error('denied'));
    await expect(state().startRecording('run')).rejects.toThrow('denied');
    expect(state().status).toBe('idle');
  });
});

describe('sessionStore', () => {
  const auth = supabase.auth;
  const data = { user, session: { token: 't' } };

  beforeEach(() => useSessionStore.getState().setSession({ user: null, session: null }));

  it('signs in and out', async () => {
    auth.signInWithPassword.mockResolvedValue({ data, error: null });
    auth.signOut.mockResolvedValue({ error: null });
    await useSessionStore.getState().signIn(' a@b.test ', 'x');
    expect(auth.signInWithPassword).toHaveBeenCalledWith({ email: 'a@b.test', password: 'x' });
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

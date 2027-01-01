import React from 'react';
import { Alert, RefreshControl, ScrollView } from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';
import RootLayout from '../app/_layout';
import FeedScreen from '../app/(tabs)/index';
import MapScreen from '../app/(tabs)/map';
import ProfileScreen from '../app/(tabs)/profile';
import RecordScreen from '../app/(tabs)/record';
import ReplayPlayer from '../components/activity/ReplayPlayer';
import { DateFilterBar } from '../components/ui/DateFilterBar';
import { useMapStore } from '../stores/mapStore';
import { useRecordingStore } from '../stores/recordingStore';
import { useSessionStore } from '../stores/sessionStore';
import { useSettingsStore } from '../stores/settingsStore';
import { listActivities } from '../services/activities';
import { watchPosition } from '../services/gpsTracking';
import { computeSplits } from '../utils/activityAnalysis';
import { calculateDistance } from '../utils/geo';
import { previewOf } from '../utils/track';
import { ALL_DATES } from '../utils/dateFilter';
import { en } from '../i18n/en';
import { fr } from '../i18n/fr';
import { supabase } from './helpers/supabaseMock';
import { route } from './helpers/routerMock';
import { parsedActivity, trackPoints } from './helpers/fixtures';

jest.mock('expo-router', () => require('./helpers/routerMock'));
jest.mock('../services/activities');
jest.mock('../services/gpsTracking');

const mockToast = { showInfo: jest.fn(), showSuccess: jest.fn(), showError: jest.fn() };
jest.mock('../contexts/ToastContext', () => ({
  useToast: () => mockToast,
  ToastProvider: ({ children }: any) => children,
}));
jest.mock('../components/ui/ImportButton', () => ({ ImportButton: () => null }));

const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
/** Appuie sur le bouton `text` de la dernière boîte de dialogue. */
const answer = async (text: string) => {
  const buttons = alert.mock.calls.at(-1)![2]!;
  await act(async () => {
    await buttons.find((b) => b.text === text)!.onPress?.();
  });
};

// Les magasins réels, que certains tests remplacent en partie.
const realMap = useMapStore.getState();
const realRecording = useRecordingStore.getState();

const stopWatching = jest.fn();
let emit: (lat: number, altitude?: number) => void;

const summary = (id: string) => ({
  ...parsedActivity(),
  id,
  title: `sortie ${id}`,
  preview: previewOf(parsedActivity().points),
});

beforeEach(() => {
  jest.clearAllMocks();
  (watchPosition as jest.Mock).mockImplementation(async (onPoint) => {
    emit = (lat, altitude_m = 0) =>
      onPoint({ lat, lng: 4, altitude_m, speed_ms: 3, heart_rate: null, timestamp: new Date() });
    return stopWatching;
  });
  useMapStore.setState({ ...realMap, activities: [], dateFilter: ALL_DATES });
  useRecordingStore.setState(realRecording);
});
afterEach(() => {
  act(() => realRecording.cancelRecording());
});

describe('recording after a pause', () => {
  it('does not count what was covered while paused', async () => {
    const state = () => useRecordingStore.getState();
    await state().startRecording('run');
    emit(45, 100);
    state().pauseRecording();
    state().resumeRecording();
    emit(45.01, 150);
    expect(state().session!.totalDistance).toBe(0);
    expect(state().session!.totalElevation).toBe(0);
    emit(45.011, 160);
    expect(state().session!.totalDistance).toBeCloseTo(111, 0);
    expect(state().session!.totalElevation).toBe(10);
  });
});

describe('recording and the signed-in account', () => {
  let auth: (session: unknown) => void;
  const account = (id: string) => ({ user: { id } });
  const state = () => useRecordingStore.getState();

  beforeEach(async () => {
    route.segments = ['(tabs)'];
    useSessionStore.setState({ user: null, session: null, isLoading: true });
    supabase.auth.onAuthStateChange.mockImplementation((callback: any) => {
      auth = (session) => act(() => callback('EVENT', session));
      return { data: { subscription: { unsubscribe: jest.fn() } } };
    });
    render(<RootLayout />);
    auth(account('u1'));
    await act(() => state().startRecording('run'));
  });

  it('pauses when the session is lost, and keeps it for the same account', () => {
    useMapStore.setState({ activities: [summary('a')] as any });
    auth(null);
    expect(state().status).toBe('paused');
    expect(useMapStore.getState().activities).toEqual([]);
    auth(account('u1'));
    expect(state()).toMatchObject({ status: 'paused', session: { type: 'run' } });
  });

  it('is cancelled when another account signs in after the session was lost', () => {
    auth(null);
    auth(account('u2'));
    expect(state()).toMatchObject({ status: 'idle', session: null });
    expect(stopWatching).toHaveBeenCalled();
  });

  it('is cancelled when the account changes directly', () => {
    auth(account('u2'));
    expect(state()).toMatchObject({ status: 'idle', session: null });
  });
});

describe('logging out during a recording', () => {
  const signOut = jest.fn();
  const logOut = async () => {
    useSessionStore.setState({ user: { email: 'ana@b.test' } as any, signOut });
    await act(() => useRecordingStore.getState().startRecording('run'));
    const screen = render(<ProfileScreen />);
    fireEvent.press(screen.getByText('Log Out'));
  };

  it('warns, then cancels the recording', async () => {
    await logOut();
    expect(alert.mock.calls.at(-1)![1]).toBe(en.profile.logOutRecording);
    expect(useRecordingStore.getState().status).toBe('tracking');
    await answer('Log Out');
    expect(signOut).toHaveBeenCalled();
    expect(useRecordingStore.getState()).toMatchObject({ status: 'idle', session: null });
  });

  it('shows a toast and keeps the recording when signing out fails', async () => {
    signOut.mockRejectedValueOnce(new Error('offline'));
    await logOut();
    await answer('Log Out');
    expect(mockToast.showError).toHaveBeenCalledWith(en.profile.logOutFailed);
    expect(useRecordingStore.getState().status).toBe('tracking');
  });
});

describe('the recording summary', () => {
  const addActivity = jest.fn();
  const session = { type: 'run', points: trackPoints(3), totalDistance: 1000, totalElevation: 10, startTime: new Date() };
  const completed = () =>
    useRecordingStore.setState({ status: 'completed', session: session as any, elapsedSeconds: 300 });

  beforeEach(() => {
    addActivity.mockReset();
    useMapStore.setState({ addActivity });
    completed();
  });

  it('inserts once when Save is tapped twice', async () => {
    let finish!: () => void;
    addActivity.mockReturnValue(new Promise<void>((resolve) => { finish = resolve; }));
    const screen = render(<RecordScreen />);
    fireEvent.press(screen.getByText(en.record.save));
    fireEvent.press(screen.getByText(en.record.save));
    await act(async () => finish());
    expect(addActivity).toHaveBeenCalledTimes(1);
  });

  it('forgets the typed name once saved', async () => {
    const screen = render(<RecordScreen />);
    fireEvent.changeText(screen.getByLabelText(en.record.nameLabel), 'Footing');
    await act(async () => fireEvent.press(screen.getByText(en.record.save)));
    act(() => completed());
    expect(screen.getByLabelText(en.record.nameLabel).props.value).toBe('');
  });

  it('forgets the typed name once discarded', async () => {
    const screen = render(<RecordScreen />);
    fireEvent.changeText(screen.getByLabelText(en.record.nameLabel), 'Footing');
    fireEvent.press(screen.getByText(en.record.discard));
    await answer(en.record.discard);
    act(() => completed());
    expect(screen.getByLabelText(en.record.nameLabel).props.value).toBe('');
  });

  it('translates Save and Discard', () => {
    useSettingsStore.setState({ language: 'fr' });
    const screen = render(<RecordScreen />);
    expect(screen.getByText(fr.record.save)).toBeTruthy();
    expect(screen.getByText(fr.record.discard)).toBeTruthy();
  });
});

describe('refreshing the feed', () => {
  const load = listActivities as jest.Mock;

  it('keeps the list and shows an error when loading fails', async () => {
    useMapStore.setState({ activities: [summary('a')] as any });
    load.mockRejectedValueOnce(new Error('offline'));
    const screen = render(<FeedScreen />);
    await act(async () => screen.UNSAFE_getByType(RefreshControl as any).props.onRefresh());
    expect(screen.getByText('sortie a')).toBeTruthy();
    expect(mockToast.showError).toHaveBeenCalledWith(en.feed.refreshFailed);
    expect(mockToast.showInfo).not.toHaveBeenCalled();
  });

  it('can be pulled when the feed is empty', async () => {
    load.mockResolvedValueOnce([summary('b')]);
    const screen = render(<FeedScreen />);
    const { refreshControl } = screen.UNSAFE_getByType(ScrollView).props;
    await act(async () => refreshControl.props.onRefresh());
    expect(screen.getByText('sortie b')).toBeTruthy();
  });
});

describe('kilometre splits', () => {
  const point = (lat: number, seconds: number, altitude_m: number) => ({
    lat,
    lng: 4,
    altitude_m,
    heart_rate: 150,
    timestamp: new Date(1_000_000 + seconds * 1000),
  });

  it('carries the overshoot of each boundary into the next split', () => {
    const points = trackPoints(101);
    const total = calculateDistance(points[0].lat, 4, points[100].lat, 4);
    const splits = computeSplits(points);
    expect(splits).toHaveLength(3);
    expect(splits[0].distance_m).toBeCloseTo(1000, 6);
    expect(splits[1].distance_m).toBeCloseTo(1000, 6);
    expect(splits[2].distance_m).toBeCloseTo(total - 2000, 3);
  });

  it('shares one long segment between several splits', () => {
    const lat = 45 + 0.0225; // environ 2,5 km en un seul segment
    const total = calculateDistance(45, 4, lat, 4);
    // Un intervalle de 50 s reste du temps d'effort.
    const splits = computeSplits([point(45, 0, 100), point(lat, 50, 350)]);
    expect(splits.map((s) => s.partial)).toEqual([false, false, true]);
    expect(splits[0].pace_s).toBeCloseTo((50 / total) * 1000, 6);
    expect(splits[1].elevation_m).toBeCloseTo((250 / total) * 1000, 6);
    expect(splits.reduce((sum, s) => sum + s.elevation_m, 0)).toBeCloseTo(250, 6);
  });
});

describe('date filter', () => {
  it('keeps the typed dates when switching to another preset and back', () => {
    const screen = render(<DateFilterBar />);
    const chip = (name: string) => fireEvent.press(screen.getByText(name));
    chip(en.filter.custom);
    fireEvent.changeText(screen.getByLabelText(en.filter.hint(en.filter.from)), '05/03/2026');
    fireEvent.changeText(screen.getByLabelText(en.filter.hint(en.filter.to)), '20/03/2026');
    chip(en.filter['7d']);
    chip(en.filter.custom);
    expect(screen.getByLabelText(en.filter.hint(en.filter.from)).props.value).toBe('05/03/2026');
    expect(screen.getByLabelText(en.filter.hint(en.filter.to)).props.value).toBe('20/03/2026');
    expect(useMapStore.getState().dateFilter).toEqual({
      preset: 'custom',
      from: new Date(2026, 2, 5),
      to: new Date(2026, 2, 20),
    });
  });
});

describe('map card', () => {
  it('disappears when its activity is filtered out', () => {
    useMapStore.setState({ activities: [summary('a')] as any });
    const screen = render(<MapScreen />);
    fireEvent(screen.getByTestId('map-source'), 'press', {
      nativeEvent: { features: [{ properties: { id: 'a' } }] },
    });
    expect(screen.getByText('sortie a')).toBeTruthy();
    // La sortie date de juin 2026.
    act(() => useMapStore.getState().setDateFilter({ preset: 'custom', from: new Date(2030, 0, 1) }));
    expect(screen.queryByText('sortie a')).toBeNull();
  });
});

describe('replay progress', () => {
  it('reaches 100% on the last point', () => {
    const screen = render(<ReplayPlayer points={trackPoints(3)} />);
    fireEvent.press(screen.getByLabelText(en.replay.forward));
    expect(screen.getByLabelText(en.replay.progress).props.accessibilityValue.now).toBe(100);
  });
});

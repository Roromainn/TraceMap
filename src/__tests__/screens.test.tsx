import React from 'react';
import { Alert, FlatList } from 'react-native';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import FeedScreen from '../app/(tabs)/index';
import ProfileScreen from '../app/(tabs)/profile';
import RecordScreen from '../app/(tabs)/record';
import ActivityDetailScreen from '../app/activity/[id]';
import { useMapStore } from '../stores/mapStore';
import { useRecordingStore } from '../stores/recordingStore';
import { useSessionStore } from '../stores/sessionStore';
import { useSettingsStore } from '../stores/settingsStore';
import { getActivity } from '../services/activities';
import { ActivityActions } from '../components/activity/ActivityActions';
import { parseGPX } from '../services/gpxParser';
import { route, router } from './helpers/routerMock';
import { parsedActivity, trackPoints } from './helpers/fixtures';

jest.mock('expo-router', () => require('./helpers/routerMock'));
jest.mock('../services/activities');
jest.mock('../services/gpxParser');

const mockToast = { showInfo: jest.fn(), showSuccess: jest.fn(), showError: jest.fn() };
jest.mock('../contexts/ToastContext', () => ({ useToast: () => mockToast }));

let mockImportArgs: [string, string, string?] = ['<gpx/>', 'run.gpx'];
jest.mock('../components/ui/ImportButton', () => {
  const { Text } = require('react-native');
  return {
    ImportButton: ({ onFileSelected }: any) => (
      <Text onPress={() => onFileSelected(...mockImportArgs)}>Import GPX</Text>
    ),
  };
});

const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
/** Appuie sur le bouton `text` de la dernière boîte de dialogue. */
const answer = async (text: string) => {
  const buttons = alert.mock.calls.at(-1)![2]!;
  await act(async () => {
    await buttons.find((b) => b.text === text)!.onPress?.();
  });
};

beforeEach(() => {
  jest.clearAllMocks();
  mockImportArgs = ['<gpx/>', 'run.gpx'];
});

describe('FeedScreen', () => {
  const store = { addActivity: jest.fn(), loadActivities: jest.fn() };
  const card = (id: string, type: string, speed = 3, duration = 100) => ({
    ...parsedActivity(),
    id,
    title: `sortie ${id}`,
    stats: { ...parsedActivity().stats, type, avg_speed_ms: speed, duration_s: duration },
  });
  beforeEach(() => useMapStore.setState({ ...store, activities: [] }));

  it('offers to record when empty', () => {
    const screen = render(<FeedScreen />);
    fireEvent.press(screen.getByTestId('fab-add'));
    expect(router.push).toHaveBeenCalledWith('/(tabs)/record');
  });

  it('lists activities, opens one and refreshes', async () => {
    useMapStore.setState({
      activities: [
        card('1', 'run', 3, 3725),
        card('2', 'ride', 0),
        card('3', 'hike'),
        card('4', 'other'),
      ] as any,
    });
    const screen = render(<FeedScreen />);
    expect(screen.getByText('1:02:05')).toBeTruthy();
    expect(screen.getByText('--:--')).toBeTruthy();
    fireEvent.press(screen.getByText('sortie 1'));
    expect(router.push).toHaveBeenCalledWith('/activity/1');
    fireEvent.press(screen.getByLabelText('Record an activity'));
    const list = screen.UNSAFE_getByType(FlatList);
    expect(list.props.keyExtractor({ id: '1' })).toBe('1');
    await act(async () => list.props.refreshControl.props.onRefresh());
    expect(store.loadActivities).toHaveBeenCalled();
    expect(mockToast.showInfo).toHaveBeenCalled();
  });

  it('imports a GPX file', async () => {
    (parseGPX as jest.Mock).mockResolvedValue({ id: 'parsed' });
    const screen = render(<FeedScreen />);
    fireEvent.press(screen.getByText('Import GPX'));
    await waitFor(() => expect(mockToast.showSuccess).toHaveBeenCalled());
    expect(store.addActivity).toHaveBeenCalledWith({ id: 'parsed' }, 'run', 'gpx_import');
  });

  it('shows import errors', async () => {
    const screen = render(<FeedScreen />);
    mockImportArgs = ['', 'x', 'mauvais fichier'];
    fireEvent.press(screen.getByText('Import GPX'));
    expect(mockToast.showError).toHaveBeenCalledWith('mauvais fichier');
    mockImportArgs = ['<gpx/>', 'run.gpx'];
    (parseGPX as jest.Mock).mockRejectedValueOnce(new Error('illisible'));
    fireEvent.press(screen.getByText('Import GPX'));
    await waitFor(() => expect(mockToast.showError).toHaveBeenCalledWith('illisible'));
  });
});

describe('ProfileScreen', () => {
  const signOut = jest.fn();
  beforeEach(() => {
    useSessionStore.setState({ user: { email: 'ana@b.test' } as any, signOut });
    useMapStore.setState({ getMonthlyDistance: () => 12.34 });
  });

  it('shows the athlete and changes the speed unit', () => {
    const screen = render(<ProfileScreen />);
    expect(screen.getByText('ANA')).toBeTruthy();
    expect(screen.getByText('12.3')).toBeTruthy();
    fireEvent.press(screen.getByText(/^Speed:/));
    fireEvent.press(screen.getAllByText('km/h').at(-1)!);
    expect(useSettingsStore.getState().speedUnit).toBe('km_h');
    fireEvent.press(screen.getByText(/^Speed:/));
    expect(screen.queryByText(/mile/)).toBeNull();
  });

  it('logs out after confirmation', async () => {
    const screen = render(<ProfileScreen />);
    fireEvent.press(screen.getByText('Log Out'));
    expect(signOut).not.toHaveBeenCalled();
    await answer('Se déconnecter');
    expect(signOut).toHaveBeenCalled();
  });

  it('falls back when there is no user', () => {
    useSessionStore.setState({ user: null });
    expect(render(<ProfileScreen />).getByText('ATHLETE')).toBeTruthy();
  });
});

describe('RecordScreen', () => {
  const actions = {
    startRecording: jest.fn(),
    pauseRecording: jest.fn(),
    resumeRecording: jest.fn(),
    stopRecording: jest.fn(),
    cancelRecording: jest.fn(),
  };
  const addActivity = jest.fn();
  const session = { type: 'run', points: trackPoints(3), totalDistance: 1000, totalElevation: 10, startTime: new Date() };
  const recording = (extra: object = {}) =>
    useRecordingStore.setState({
      ...actions,
      status: 'tracking',
      elapsedSeconds: 300,
      session: session as any,
      ...extra,
    });
  beforeEach(() => {
    useRecordingStore.setState({ ...actions, status: 'idle', session: null, elapsedSeconds: 0 });
    useMapStore.setState({ addActivity });
  });

  it('starts the chosen activity and can go back', async () => {
    const screen = render(<RecordScreen />);
    fireEvent.press(screen.getByText('Cycling'));
    await act(async () => fireEvent.press(screen.getByText('Start Ride')));
    expect(actions.startRecording).toHaveBeenCalledWith('ride');
    fireEvent.press(screen.getByLabelText('Back'));
    expect(router.back).toHaveBeenCalled();
    actions.startRecording.mockRejectedValueOnce(new Error('GPS refusé'));
    await act(async () => fireEvent.press(screen.getByText('Start Ride')));
    expect(mockToast.showError).toHaveBeenCalledWith('GPS refusé');
  });

  it('shows live figures, pauses and resumes', () => {
    recording({ elapsedSeconds: 3725 });
    const screen = render(<RecordScreen />);
    expect(screen.getByText('01:02:05')).toBeTruthy();
    fireEvent.press(screen.getByLabelText('Pause recording'));
    expect(actions.pauseRecording).toHaveBeenCalled();
    act(() => recording({ status: 'paused', session: null }));
    expect(screen.getByText('Waiting for GPS...')).toBeTruthy();
    fireEvent.press(screen.getByLabelText('Resume recording'));
    expect(actions.resumeRecording).toHaveBeenCalled();
  });

  it('abandons the recording after confirmation', async () => {
    recording();
    fireEvent.press(render(<RecordScreen />).getByLabelText('End recording'));
    await answer('End');
    expect(actions.cancelRecording).toHaveBeenCalled();
  });

  it('refuses to stop before ten seconds and reports stop errors', async () => {
    recording({ elapsedSeconds: 5 });
    const screen = render(<RecordScreen />);
    await act(async () => fireEvent.press(screen.getByLabelText('Stop recording')));
    expect(actions.stopRecording).not.toHaveBeenCalled();
    act(() => recording());
    actions.stopRecording.mockImplementationOnce(() => {
      throw new Error('panne');
    });
    await act(async () => fireEvent.press(screen.getByLabelText('Stop recording')));
    expect(mockToast.showError).toHaveBeenCalledWith('panne');
  });

  const stopped = async () => {
    recording();
    actions.stopRecording.mockImplementationOnce(() => useRecordingStore.setState({ status: 'completed' }));
    const screen = render(<RecordScreen />);
    await act(async () => fireEvent.press(screen.getByLabelText('Stop recording')));
    return screen;
  };

  it('saves under the typed name', async () => {
    const screen = await stopped();
    fireEvent.changeText(screen.getByLabelText('Activity name'), ' Footing ');
    await act(async () => fireEvent.press(screen.getByText('Save Activity')));
    expect(addActivity).toHaveBeenCalledWith(expect.objectContaining({ points: session.points }), 'Footing', 'recording');
    expect(mockToast.showSuccess).toHaveBeenCalled();
    expect(router.push).toHaveBeenCalledWith('/(tabs)');
  });

  it('reports a save failure and can discard instead', async () => {
    addActivity.mockRejectedValueOnce(new Error('refusé'));
    const screen = await stopped();
    await act(async () => fireEvent.press(screen.getByText('Save Activity')));
    expect(mockToast.showError).toHaveBeenCalledWith('refusé');
    fireEvent.press(screen.getByText('Discard'));
    await answer('Discard');
    expect(actions.cancelRecording).toHaveBeenCalled();
  });
});

describe('ActivityDetailScreen', () => {
  const load = getActivity as jest.Mock;
  const stats = {
    distance_m: 2500,
    duration_s: 3725,
    elevation_m: 100,
    avg_speed_ms: 5,
    avg_hr: 150 as number | null,
    started_at: new Date('2026-06-15T10:00:00Z'),
    type: 'run' as const,
  };
  const activity = { id: 'a1', title: 'Sortie longue', stats };
  // Second kilomètre couru plus lentement : un seul kilomètre est « le plus rapide ».
  const rows = trackPoints(101).map((p, i) => ({
    ...p,
    timestamp: new Date(1_000_000 + (i <= 50 ? i * 5000 : 250_000 + (i - 50) * 6000)),
  }));
  beforeEach(() => {
    route.id = 'a1';
  });

  it('shows the statistics, charts and splits', async () => {
    load.mockResolvedValue({ ...activity, points: rows });
    const screen = render(<ActivityDetailScreen />);
    await waitFor(() => expect(screen.getByText('Sortie longue')).toBeTruthy());
    expect(screen.getAllByText('150 bpm').length).toBeGreaterThan(0);
    expect(screen.getByLabelText(/Kilomètre 1, allure 3 minutes/)).toBeTruthy();
    expect(screen.getAllByLabelText(/le plus rapide/)).toHaveLength(1);
    expect(screen.getAllByTestId('map-view')).toHaveLength(2); // trace et replay
    fireEvent.press(screen.getByLabelText('Vue inclinée'));
    expect(screen.getByLabelText('Vue inclinée').props.accessibilityState).toEqual({ checked: true });
    const actions = screen.UNSAFE_getByType(ActivityActions);
    act(() => actions.props.onEdited({ ...actions.props.activity, title: 'Renommée' }));
    expect(screen.getByText('Renommée')).toBeTruthy();
    act(() => actions.props.onDeleted());
    expect(router.back).toHaveBeenCalled();
  });

  it('copes with an activity without points or heart rate', async () => {
    load.mockResolvedValue({ ...activity, title: '', stats: { ...stats, avg_hr: null }, points: [] });
    const screen = render(<ActivityDetailScreen />);
    await waitFor(() => expect(screen.getByText('No GPS points')).toBeTruthy());
    expect(screen.queryByText('150 bpm')).toBeNull();
  });

  it.each([
    ['not found', () => load.mockResolvedValue(null)],
  ])('says so when the activity is %s', async (_case, arrange) => {
    arrange();
    const screen = render(<ActivityDetailScreen />);
    await waitFor(() => expect(screen.queryByText('Chargement...')).toBeNull());
    fireEvent.press(screen.getByText('Retour'));
    expect(router.back).toHaveBeenCalled();
  });

  it('keeps loading without an id', () => {
    route.id = undefined;
    expect(render(<ActivityDetailScreen />).getByText('Chargement...')).toBeTruthy();
    expect(load).not.toHaveBeenCalled();
  });
});

import React from 'react';
import { Alert, Modal } from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system';
import MapScreen from '../app/(tabs)/map';
import StatsScreen from '../app/(tabs)/stats';
import { DateFilterBar } from '../components/ui/DateFilterBar';
import { ActivityActions } from '../components/activity/ActivityActions';
import { VictoryChart } from 'victory-native';
import { LineChart } from '../components/activity/LineChart';
import { SpeedChart } from '../components/activity/SpeedChart';
import { TerrainMap } from '../components/map/TerrainMap';
import { useMapStore } from '../stores/mapStore';
import { useSettingsStore } from '../stores/settingsStore';
import { exportActivity } from '../services/exportActivity';
import { parseGPX } from '../services/gpxParser';
import { ALL_DATES, filterByDate, parseDate } from '../utils/dateFilter';
import { inMonth, monthGrid, monthlyTotals, totals } from '../utils/trends';
import { exportFileName, toGPX, toTCX } from '../utils/exportFormats';
import { downsample, previewOf } from '../utils/track';
import { computeSplits, distancesAlong, speedProfile } from '../utils/activityAnalysis';
import { formatElevation, toDistance, toElevation } from '../utils/units';
import { formatDistance } from '../utils/format';
import { boundsOf } from '../components/map/mapStyle';
import { router } from './helpers/routerMock';
import { parsedActivity, trackPoints } from './helpers/fixtures';

jest.mock('expo-router', () => require('./helpers/routerMock'));

const mockToast = { showInfo: jest.fn(), showSuccess: jest.fn(), showError: jest.fn() };
jest.mock('../contexts/ToastContext', () => ({ useToast: () => mockToast }));

const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});

const activity = (id: string, started_at = new Date(), preview: [number, number][] = [[4, 45], [4.01, 45.01]]) => ({
  ...parsedActivity(),
  id,
  title: `sortie ${id}`,
  preview,
  stats: { ...parsedActivity().stats, started_at },
});

const editActivity = jest.fn();
const removeActivity = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  useMapStore.setState({ activities: [], dateFilter: ALL_DATES, editActivity, removeActivity });
  useSettingsStore.setState({ speedUnit: 'min_km' });
});

describe('dates and totals', () => {
  const now = new Date(2026, 5, 30, 12);
  const at = (y: number, m: number, d: number) => activity(`${m}-${d}`, new Date(y, m, d, 8));
  const list = [at(2026, 5, 30), at(2026, 5, 24), at(2026, 4, 10), at(2025, 0, 1)];

  it('filters by preset and by chosen days', () => {
    const count = (filter: Parameters<typeof filterByDate>[1]) => filterByDate(list, filter, now).length;
    expect(count(ALL_DATES)).toBe(4);
    expect(count({ preset: '7d' })).toBe(2);
    expect(count({ preset: '90d' })).toBe(3);
    expect(count({ preset: 'custom', from: new Date(2026, 4, 10), to: new Date(2026, 5, 24) })).toBe(2);
    expect(count({ preset: 'custom' })).toBe(4);
  });

  it('reads French dates only when they exist', () => {
    expect(parseDate(' 5/3/2026 ')).toEqual(new Date(2026, 2, 5));
    expect(parseDate('31/02/2026')).toBeNull();
    expect(parseDate('2026-03-05')).toBeNull();
  });

  it('totals by month and lays out a calendar', () => {
    expect(totals(list)).toMatchObject({ count: 4, distance_m: 16200 });
    expect(inMonth(list, 2026, 5)).toHaveLength(2);
    expect(monthlyTotals(list, 3, now).map((m) => m.count)).toEqual([0, 1, 2]);
    const grid = monthGrid(2026, 5); // juin 2026 commence un lundi
    expect(grid[0][0]).toBe(1);
    expect(grid.flat().filter(Boolean)).toHaveLength(30);
  });
});

describe('tracks and units', () => {
  it('downsamples keeping both ends', () => {
    expect(downsample([1, 2, 3, 4, 5], 3)).toEqual([1, 3, 5]);
    expect(previewOf(trackPoints(2))).toEqual([[4, 45], [4, 45.000225]]);
    expect(boundsOf([[4, 45], [5, 46]]).ne[0]).toBeCloseTo(5.001);
  });

  it('measures distance, speed and splits', () => {
    const points = trackPoints(100);
    expect(distancesAlong(points)[99]).toBeCloseTo(2477, -1);
    const profile = speedProfile(points, 10);
    expect(profile).toHaveLength(10);
    expect(profile[0].speed_ms).toBeCloseTo(5, 1);
    expect(computeSplits(points, 1609.34)).toHaveLength(2);
  });

  it('converts to miles and feet', () => {
    expect(formatDistance(1609.34, 'mph')).toBe('1.00 mi');
    expect(formatElevation(100, 'min_mile')).toBe('328 ft');
    expect(toDistance(1500, 'km_h')).toBe(1.5);
  });
});

describe('GPX import details', () => {
  const gpx = (type: string, time = '') =>
    `<gpx><metadata><time>2026-05-01T07:00:00Z</time></metadata><trk><type>${type}</type><trkseg><trkpt lat="45" lon="4">${time}</trkpt><trkpt lat="45.001" lon="4">${time}</trkpt></trkseg></trk></gpx>`;

  it.each([['running', 'run'], ['9', 'run'], ['cycling', 'ride'], ['hiking', 'hike'], ['yoga', 'other']])(
    'reads the type %s', async (raw, type) => {
      await expect(parseGPX(gpx(raw))).resolves.toMatchObject({ stats: { type } });
    });

  it('does not invent a duration without timestamps', async () => {
    const { stats } = await parseGPX(gpx('running'));
    expect(stats).toMatchObject({ duration_s: 0, avg_speed_ms: 0, started_at: new Date('2026-05-01T07:00:00Z') });
  });
});

describe('export', () => {
  const full = { ...activity('e'), title: 'Run <1> / soir', points: [...trackPoints(2), ...trackPoints(1, null)] };

  it('writes a GPX that the parser reads back', async () => {
    const read = await parseGPX(toGPX(full));
    expect(read.points).toHaveLength(3);
    expect(read.points[0]).toMatchObject({ lat: 45, heart_rate: 150 });
    expect(read.stats.type).toBe('run');
    expect(toTCX(full)).toContain('<Activity Sport="Running">');
    expect(exportFileName(full.title, 'gpx')).toBe('Run -1- - soir.gpx');
    expect(exportFileName('///', 'tcx')).toBe('-.tcx');
  });

  it('shares the file, or says sharing is unavailable', async () => {
    await exportActivity(full, 'tcx');
    expect(FileSystem.writeAsStringAsync).toHaveBeenCalledWith(expect.stringMatching(/\.tcx$/), expect.stringContaining('<TrainingCenterDatabase'));
    expect(Sharing.shareAsync).toHaveBeenCalled();
    (Sharing.isAvailableAsync as jest.Mock).mockResolvedValueOnce(false);
    await expect(exportActivity(full, 'gpx')).rejects.toThrow('indisponible');
  });
});

describe('DateFilterBar', () => {
  it('chooses a preset or typed dates', () => {
    const screen = render(<DateFilterBar />);
    fireEvent.press(screen.getByText('30 jours'));
    expect(useMapStore.getState().dateFilter).toEqual({ preset: '30d' });
    fireEvent.press(screen.getByText('Dates'));
    fireEvent.changeText(screen.getByLabelText(/^Du/), '01/06/2026');
    fireEvent.changeText(screen.getByLabelText(/^Au/), '30/06/2026');
    expect(useMapStore.getState().dateFilter).toEqual({ preset: 'custom', from: new Date(2026, 5, 1), to: new Date(2026, 5, 30) });
  });
});

describe('two filter bars', () => {
  it('shows on one the dates typed on the other', () => {
    const screen = render(<><DateFilterBar /><DateFilterBar /></>);
    fireEvent.press(screen.getAllByText('Dates')[0]);
    const [first, second] = screen.getAllByLabelText(/^Du/);
    fireEvent.changeText(first, '01/06/2026');
    expect(second.props.value).toBe('01/06/2026');
    fireEvent.changeText(first, '01/06/20');
    expect(first.props.value).toBe('01/06/20');
    expect(second.props.value).toBe('');
  });
});

describe('MapScreen', () => {
  it('says when there is nothing to show', () => {
    const screen = render(<MapScreen />);
    expect(screen.getByText('Aucun parcours sur la période')).toBeTruthy();
  });

  it('draws the traces, opens one, switches to heatmap and tilts', () => {
    useMapStore.setState({ activities: [activity('a'), activity('b'), activity('sans', new Date(), [])] });
    const screen = render(<MapScreen />);
    expect(screen.getByLabelText('Carte de 2 parcours')).toBeTruthy();
    act(() => screen.getByTestId('map-source').props.onPress({ features: [{ properties: { id: 'b' } }] }));
    fireEvent.press(screen.getByText('sortie b'));
    expect(router.push).toHaveBeenCalledWith('/activity/b');
    act(() => screen.getByTestId('map-source').props.onPress({ features: [] }));
    fireEvent.press(screen.getByText('Carte de chaleur'));
    expect(screen.getByTestId('map-line').props.style.lineOpacity).toBeLessThan(1);
    fireEvent.press(screen.getByText('Vue inclinée'));
    expect(screen.getByTestId('map-camera').props.pitch).toBe(60);
  });
});

describe('TerrainMap', () => {
  it('marks a position', () => {
    const points = trackPoints(3);
    const screen = render(<TerrainMap points={points} marker={points[1]} tilted />);
    expect(screen.getByTestId('map-circle')).toBeTruthy();
  });
});

describe('LineChart', () => {
  const domainOf = (ys: number[]) =>
    render(<LineChart testID="c" label="c" data={ys.map((y, x) => ({ x, y }))} />)
      .UNSAFE_getByType(VictoryChart).props.domain;

  it('keeps one unit of height for a flat curve, and leaves the others alone', () => {
    expect(domainOf([12, 12.000000001])).toEqual({ y: [11.5, 12.000000001 + 0.5] });
    expect(domainOf([8, 12])).toBeUndefined();
  });
});

describe('SpeedChart', () => {
  it('describes the speed range, or draws nothing without movement', () => {
    expect(render(<SpeedChart points={trackPoints(20)} />).getByLabelText(/Vitesse, de .* km\/h/)).toBeTruthy();
    expect(render(<SpeedChart points={trackPoints(1)} />).toJSON()).toBeNull();
  });
});

describe('StatsScreen', () => {
  it('converts the elevation change to feet', () => {
    useSettingsStore.setState({ speedUnit: 'mph' });
    useMapStore.setState({ activities: [activity('a', new Date())] });
    const { elevation_m } = useMapStore.getState().activities[0].stats;
    const screen = render(<StatsScreen />);
    expect(screen.getByText(`+${toElevation(elevation_m, 'mph').toFixed(0)}`)).toBeTruthy();
  });

  it('shows the calendar, the month and the trends', () => {
    const now = new Date();
    useMapStore.setState({ activities: [activity('a', new Date(now.getFullYear(), now.getMonth(), 1, 9))] });
    const screen = render(<StatsScreen />);
    const month = now.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
    fireEvent.press(screen.getByLabelText(`1 ${month}, avec activité`));
    fireEvent.press(screen.getByText('sortie a'));
    expect(router.push).toHaveBeenCalledWith('/activity/a');
    fireEvent.press(screen.getByLabelText(`2 ${month}`));
    expect(screen.getByText('Aucune activité ce jour-là')).toBeTruthy();
    expect(screen.getByText('+4.0')).toBeTruthy();
    fireEvent.press(screen.getByLabelText('Mois précédent'));
    expect(screen.queryByText('Aucune activité ce jour-là')).toBeNull();
    fireEvent.press(screen.getByLabelText('Mois suivant'));
    expect(screen.getByLabelText(`1 ${month}, avec activité`)).toBeTruthy();
  });
});

describe('ActivityActions', () => {
  const props = { onEdited: jest.fn(), onDeleted: jest.fn() };
  const target = { ...activity('a'), points: trackPoints(3) };
  const answer = async (text: string) => {
    const buttons = alert.mock.calls.at(-1)![2]!;
    await act(async () => { await buttons.find((b) => b.text === text)!.onPress?.(); });
  };
  const press = async (screen: ReturnType<typeof render>, label: string) =>
    act(async () => fireEvent.press(screen.getByLabelText(label)));

  it('renames and retypes', async () => {
    const screen = render(<ActivityActions activity={target} {...props} />);
    await press(screen, 'Modifier');
    fireEvent.changeText(screen.getByLabelText("Nom de l'activité"), ' Soir ');
    await press(screen, 'Cycling');
    await press(screen, 'Enregistrer');
    expect(editActivity).toHaveBeenCalledWith('a', { title: 'Soir', type: 'ride' });
    expect(props.onEdited).toHaveBeenCalledWith(expect.objectContaining({ title: 'Soir' }));
  });

  it('keeps the old name when emptied, reports failures and can be cancelled', async () => {
    editActivity.mockRejectedValueOnce(new Error('denied'));
    const screen = render(<ActivityActions activity={target} {...props} />);
    await press(screen, 'Modifier');
    fireEvent.changeText(screen.getByLabelText("Nom de l'activité"), '  ');
    await press(screen, 'Enregistrer');
    expect(editActivity).toHaveBeenCalledWith('a', { title: 'sortie a', type: 'run' });
    expect(mockToast.showError).toHaveBeenCalledWith('denied');
    await press(screen, 'Annuler');
    expect(screen.queryByText("Modifier l'activité")).toBeNull();
  });

  it('closes on the system back button', async () => {
    const screen = render(<ActivityActions activity={target} {...props} />);
    await press(screen, 'Modifier');
    act(() => screen.UNSAFE_getByType(Modal).props.onRequestClose());
    expect(screen.queryByText("Modifier l'activité")).toBeNull();
  });

  it('exports and deletes after confirmation', async () => {
    const screen = render(<ActivityActions activity={target} {...props} />);
    await press(screen, 'GPX');
    await press(screen, 'TCX');
    expect(Sharing.shareAsync).toHaveBeenCalledTimes(2);
    await press(screen, 'Supprimer');
    expect(removeActivity).not.toHaveBeenCalled();
    await answer('Supprimer');
    expect(removeActivity).toHaveBeenCalledWith('a');
    expect(props.onDeleted).toHaveBeenCalled();
    removeActivity.mockRejectedValueOnce({});
    await press(screen, 'Supprimer');
    await answer('Supprimer');
    expect(mockToast.showError).toHaveBeenCalledWith('Échec de la suppression');
  });
});

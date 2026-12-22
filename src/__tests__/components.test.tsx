import React from 'react';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import * as DocumentPicker from 'expo-document-picker';
import { ImportButton } from '../components/ui/ImportButton';
import { ElevationChart } from '../components/activity/ElevationChart';
import { HREvolutionChart } from '../components/activity/HREvolutionChart';
import { HRZonesChart } from '../components/activity/HRZonesChart';
import ReplayPlayer from '../components/activity/ReplayPlayer';
import { StatsBar } from '../components/activity/StatsBar';
import { TerrainMap } from '../components/map/TerrainMap';
import { trackPoints } from './helpers/fixtures';

jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));
const pick = DocumentPicker.getDocumentAsync as jest.Mock;

describe('ImportButton', () => {
  const onFile = jest.fn();
  beforeEach(() => {
    jest.clearAllMocks();
    global.fetch = jest.fn(async () => ({ text: async () => '<gpx/>' })) as any;
  });

  const press = async (result: unknown) => {
    pick.mockResolvedValueOnce(result);
    const screen = render(<ImportButton onFileSelected={onFile} />);
    fireEvent.press(screen.getByLabelText('Import a GPX file'));
    await waitFor(() => expect(screen.getByText('Import GPX')).toBeTruthy());
  };
  const file = (name: string, size = 10) => ({ canceled: false, assets: [{ name, size, uri: 'file://x' }] });

  it('reads the chosen GPX file', async () => {
    await press(file('run.GPX'));
    expect(onFile).toHaveBeenCalledWith('<gpx/>', 'run.GPX');
  });

  it('does nothing when cancelled', async () => {
    await press({ canceled: true });
    expect(onFile).not.toHaveBeenCalled();
  });

  it.each([
    [file('photo.jpg'), 'fichier .gpx'],
    [file('big.gpx', 60 * 1024 * 1024), 'trop volumineux'],
  ])('refuses an unusable file', async (result, message) => {
    await press(result);
    expect(onFile.mock.calls[0][2]).toContain(message);
  });

  it('reports a read failure', async () => {
    pick.mockRejectedValueOnce(new Error('broken'));
    const screen = render(<ImportButton onFileSelected={onFile} />);
    fireEvent.press(screen.getByLabelText('Import a GPX file'));
    await waitFor(() => expect(onFile).toHaveBeenCalledWith('', '', 'Échec de l\'import GPX'));
  });
});

describe('charts', () => {
  it('describes the elevation profile', () => {
    const screen = render(<ElevationChart points={trackPoints(5)} />);
    expect(screen.getByLabelText(/de 100 à 104 mètres/)).toBeTruthy();
  });

  it.each([100, 130, 150, 170, 195])('summarises a heart rate of %s', (hr) => {
    const screen = render(<HREvolutionChart points={trackPoints(5, hr)} />);
    expect(screen.getByLabelText(new RegExp(`moyenne ${hr}`))).toBeTruthy();
  });

  it('gives the time spent in each zone', () => {
    const screen = render(<HRZonesChart points={trackPoints(25, 150)} />);
    expect(screen.getByLabelText(/zone 3, 2 minutes/)).toBeTruthy();
    expect(screen.getByText('150 bpm')).toBeTruthy();
  });

  it('says when there is no heart rate', () => {
    expect(render(<HRZonesChart points={trackPoints(3, null)} />).getByText(/Aucune donnée/)).toBeTruthy();
    expect(render(<HREvolutionChart points={trackPoints(3, null)} />).getByText(/Aucune donnée/)).toBeTruthy();
  });
});

describe('ReplayPlayer', () => {
  it('turns back to play once the end is reached', () => {
    jest.useFakeTimers();
    const screen = render(<ReplayPlayer points={trackPoints(3)} />);
    fireEvent.press(screen.getByLabelText('Lire le parcours'));
    act(() => jest.advanceTimersByTime(1000));
    act(() => jest.advanceTimersByTime(1000));
    act(() => jest.advanceTimersByTime(1000));
    expect(screen.getByLabelText('Lire le parcours')).toBeTruthy();
    jest.useRealTimers();
  });

  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  const tick = (ms: number) => act(() => void jest.advanceTimersByTime(ms));

  it('plays and pauses', () => {
    const screen = render(<ReplayPlayer points={trackPoints(30)} />);
    fireEvent.press(screen.getByLabelText('Lire le parcours'));
    tick(1000);
    tick(1000);
    expect(screen.getByText('0:10')).toBeTruthy();
    fireEvent.press(screen.getByLabelText('Mettre en pause'));
    tick(5000);
    expect(screen.getByText('0:10')).toBeTruthy();
    screen.unmount();
  });

  it('seeks, restarts and changes speed', () => {
    const screen = render(<ReplayPlayer points={trackPoints(30)} />);
    fireEvent.press(screen.getByLabelText('Avancer de 10 points'));
    expect(screen.getByText('0:50')).toBeTruthy();
    fireEvent.press(screen.getByLabelText('Reculer de 10 points'));
    fireEvent.press(screen.getByLabelText('Avancer de 10 points'));
    fireEvent.press(screen.getByLabelText('Revenir au début'));
    expect(screen.getByText('0:00')).toBeTruthy();
    for (const speed of [2, 5, 10, 30, 1]) {
      fireEvent.press(screen.getByLabelText(/Vitesse de lecture/));
      expect(screen.getByText(`${speed}x`)).toBeTruthy();
    }
  });

  it('starts again from the beginning once finished', () => {
    const screen = render(<ReplayPlayer points={trackPoints(3)} />);
    fireEvent.press(screen.getByLabelText('Avancer de 10 points'));
    fireEvent.press(screen.getByLabelText('Lire le parcours'));
    expect(screen.getAllByText('0:00').length).toBeGreaterThan(0);
  });

  it('copes with an empty track', () => {
    const screen = render(<ReplayPlayer points={[]} />);
    expect(screen.getAllByText('0:00')).toHaveLength(2);
  });
});

describe('StatsBar and map', () => {
  it('formats long and short durations', () => {
    const screen = render(<StatsBar distance_m={4050} duration_s={3725} elevation_m={50} avg_speed_ms={0} />);
    expect(screen.getByText('4.05 km')).toBeTruthy();
    expect(screen.getByText('1:02:05')).toBeTruthy();
    screen.rerender(<StatsBar distance_m={0} duration_s={65} elevation_m={0} avg_speed_ms={1} />);
    expect(screen.getByText('1:05')).toBeTruthy();
  });

  it('draws the trace only from two points on', () => {
    const screen = render(<TerrainMap points={trackPoints(1)} />);
    expect(screen.queryByTestId('map-source')).toBeNull();
    screen.rerender(<TerrainMap points={trackPoints(2)} />);
    expect(screen.getAllByTestId('map-source')).toHaveLength(1);
  });
});
